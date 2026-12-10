export function normalizeIndonesianPhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  const international = digits.startsWith("62")
    ? `+${digits}`
    : digits.startsWith("0")
      ? `+62${digits.slice(1)}`
      : digits.startsWith("8")
        ? `+62${digits}`
        : "";

  return /^\+628\d{7,11}$/.test(international) ? international : null;
}

export function parseSkills(value: string): string[] | null {
  const skills = value
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);

  if (skills.length > 15 || skills.some((skill) => skill.length > 40)) {
    return null;
  }

  return [...new Set(skills)];
}

export function isProfileTextValid(value: string, minLength: number, maxLength: number): boolean {
  return value.length >= minLength && value.length <= maxLength;
}
