/** A Channel's initial when it has no logo: its first letter, since a leading digit reads as the Número ("24 horas" → H). */
export function initial(name: string): string {
  return (/\p{L}/u.exec(name)?.[0] ?? name.trim().charAt(0)).toUpperCase();
}
