// Shared by the browser and the Vercel function. Add a calendar day, including on DST changes.
function firstDateInKyiv(now = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit"
  });
  const { year, month, day } = Object.fromEntries(
    formatter.formatToParts(now).map(part => [part.type, part.value])
  );
  return new Date(Date.UTC(+year, +month - 1, +day + 1)).toISOString().slice(0, 10);
}

if (typeof module !== "undefined") module.exports = firstDateInKyiv;
