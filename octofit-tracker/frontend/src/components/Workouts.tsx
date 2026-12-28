import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type WorkoutSuggestion = {
  title: string;
  reason: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
};

type WorkoutSuggestionsResponse = { suggestions: WorkoutSuggestion[] };

const suggestionUserEmail = 'mona@example.com';

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getJson<WorkoutSuggestionsResponse>(
      `/api/workouts/suggestions/${encodeURIComponent(suggestionUserEmail)}`,
    )
      .then(({ suggestions: loadedSuggestions }) => {
        if (active) setSuggestions(loadedSuggestions);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unknown error');
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        {error ? (
          <p role="alert">Unable to load workout suggestions: {error}</p>
        ) : suggestions === null ? (
          <p role="status">Loading workout suggestions...</p>
        ) : suggestions.length === 0 ? (
          <p>No workout suggestions yet.</p>
        ) : (
          <ul>
            {suggestions.map((suggestion, index) => (
              <li key={`${suggestion.title}-${index}`}>
                <h3 className="h5">{suggestion.title}</h3>
                <p>{suggestion.reason}</p>
                {suggestion.focus && <p>Focus: {suggestion.focus}</p>}
                {suggestion.minutes !== undefined && <p>Duration: {suggestion.minutes} minutes</p>}
                {suggestion.difficulty && <p>Difficulty: {suggestion.difficulty}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
