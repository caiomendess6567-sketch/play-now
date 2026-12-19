// In-memory flags for the current page load (reset on full reload, so the app "starts" again).
let introPlayed = false;

export function hasPlayedIntro(): boolean {
  return introPlayed;
}

export function setIntroPlayed(value: boolean): void {
  introPlayed = value;
}
