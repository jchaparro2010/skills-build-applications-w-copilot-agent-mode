import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const body = input as Record<string, unknown>;
  const { userId, teamId, type, minutes } = body;
  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || typeof type !== 'string'
    || type.trim() === ''
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes < 1
  ) {
    throw Object.assign(new Error('Valid userId, teamId, type, and minutes are required'), { status: 400 });
  }
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(teamId)) {
    throw Object.assign(new Error('Invalid user or team ID'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) {
    throw Object.assign(new Error('User or team does not exist'), { status: 404 });
  }

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Team name is required'), { status: 400 });
  }

  const body = input as Record<string, unknown>;
  if (typeof body.name !== 'string' || body.name.trim() === '') {
    throw Object.assign(new Error('Team name is required'), { status: 400 });
  }
  if (typeof body.mascot !== 'string' || body.mascot.trim() === '') {
    throw Object.assign(new Error('Team mascot is required'), { status: 400 });
  }

  const members = Array.isArray(body.members)
    ? body.members.filter((id): id is string => typeof id === 'string' && mongoose.isValidObjectId(id))
    : [];
  const team = await Team.create({
    name: body.name.trim(),
    mascot: body.mascot.trim(),
    members,
  });
  return team.toObject();
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teamIds = totals.map((entry) => entry._id).filter((id) => mongoose.isValidObjectId(id));
  const teams = await Team.find({ _id: { $in: teamIds } }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return totals
    .map((entry) => ({
      teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.toLowerCase().trim() }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const recentType = recentActivity?.type?.toLowerCase();
  const goal = typeof user.fitnessGoal === 'string' ? user.fitnessGoal.toLowerCase() : '';
  const preferredFocuses = [recentType, goal].filter((value): value is string => Boolean(value));

  const workouts = await Workout.find().lean();
  const match = workouts.find((workout) => preferredFocuses.includes(workout.focus.toLowerCase()))
    ?? workouts.find((workout) => workout.focus.toLowerCase() === recentType)
    ?? workouts[0];

  if (!match) return [];

  const reasonSource = recentActivity?.type
    ? `${recentActivity.type} activity`
    : `${goal} goal`;
  return [{
    ...match,
    reason: `Recommended for your ${reasonSource}${goal ? ` and ${goal} fitness goal` : ''}.`,
  }];
}

export { User };
