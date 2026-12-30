let activeTransitions = 0;

export function beginLoginTransition(): void {
  activeTransitions += 1;
}

export function endLoginTransition(): void {
  activeTransitions = Math.max(0, activeTransitions - 1);
}

export function isLoginTransitionActive(): boolean {
  return activeTransitions > 0;
}
