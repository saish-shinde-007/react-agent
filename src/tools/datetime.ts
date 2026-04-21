export function currentDatetime(timezone?: string): string {
  const now = new Date();
  if (timezone) {
    try {
      const fmt = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        dateStyle: "full",
        timeStyle: "long",
      });
      return `${fmt.format(now)} (${timezone})`;
    } catch (e) {
      throw new Error(`Invalid timezone "${timezone}": ${(e as Error).message}`);
    }
  }
  return `${now.toISOString()} (UTC)`;
}
