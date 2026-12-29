'use client';
import { useRetroPrompt } from '../components/RetroPrompt';
import styles from '../components/RetroPrompt.module.css';

export default function Home() {
  const retroPrompt = useRetroPrompt();

  async function launch() {
    const answer = await retroPrompt('Enter a URL:', 'ufo', 'Search');
    const url = "https://en.wikipedia.org/wiki/Unidentified_flying_object";
    const response = await fetch('/api/search');

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error);
    }

    const { html } = await response.json();

    const regex = new RegExp(
      `\\b(?:\\w+\\s+){0,5}${answer}\\b(?:\\s+\\w+){0,5}`,
      "gi"
    );

    const matches = [...html.matchAll(regex)];
    const words = matches.map(m => m[0]);
    // return words;
    if (answer !== null) alert(`Result for: ${answer}! ${words}`);
  }

  return <button className={styles.launcher} onClick={launch}>Open Retro Prompt</button>;
}