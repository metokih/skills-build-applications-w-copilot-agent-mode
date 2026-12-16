import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Workout = { title: string; reason: string };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Workout[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const email = encodeURIComponent('mona@example.com');
    getJson<{ suggestions: Workout[] }>(`/api/workouts/suggestions/${email}`)
      .then((data) => setSuggestions(data.suggestions))
      .catch(() => setError('Unable to load workout suggestions'));
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        {error ? <p role="alert">{error}</p>
          : suggestions === null ? <p role="status">Loading workout suggestions...</p>
            : suggestions.length === 0 ? <p>No workout suggestions found.</p>
              : <ul>{suggestions.map((workout, index) =>
                <li key={index}>{workout.title}: {workout.reason}</li>,
              )}</ul>}
      </div>
    </section>
  );
}
