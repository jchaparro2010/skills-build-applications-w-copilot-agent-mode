import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Activity = { type: string; minutes: number; points: number };

export default function Activities() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ activities: Activity[] }>('/api/activities')
      .then((data) => setActivities(data.activities))
      .catch((requestError: Error) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <CapabilityCard title="Activities" description="Track student activity minutes and points." loading />;
  if (error) return <CapabilityCard title="Activities" description="Track student activity minutes and points." error={error} />;
  if (activities.length === 0) return <CapabilityCard title="Activities" description="Track student activity minutes and points." empty="No activities yet." />;

  return (
    <CapabilityCard title="Activities" description="Track student activity minutes and points.">
      <ul className="list-group">
        {activities.map((activity, index) => (
          <li className="list-group-item" key={index}>
            {activity.type} - {activity.minutes} minutes - {activity.points} points
          </li>
        ))}
      </ul>
    </CapabilityCard>
  );
}
