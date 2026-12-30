/** the side of the app a check really looked at, and who was signed in there */
export interface CheckedSide {
  side: 'web' | 'phone';
  as: string;
}

let now: CheckedSide | undefined;

/** The check made inside `during` carries its side to the run page; every other check says none (nothing is worked out). */
export const checkSide = {
  during(side: CheckedSide, check: () => void): void {
    now = side;
    try {
      check();
    } finally {
      now = undefined;
    }
  },
  fields(type: string): Partial<CheckedSide> {
    return type === 'check' && now ? now : {};
  },
};
