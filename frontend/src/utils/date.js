/**
 * Converts a date value (string, number, or Date) to a Date object,
 * safely handling SQLite datetime strings by assuming UTC if no timezone is present.
 */
const parseToDate = (dateVal) => {
  if (!dateVal) return null;
  if (dateVal instanceof Date) return dateVal;
  if (typeof dateVal === 'number') return new Date(dateVal);
  if (typeof dateVal === 'string') {
    let cleanVal = dateVal.trim();
    // If it's a SQLite datetime format like "YYYY-MM-DD HH:MM:SS" (no Z, no +offset, no GMT)
    if (
      !cleanVal.includes('Z') && 
      !cleanVal.includes('+') && 
      !/[-+]\d{2}:\d{2}$/.test(cleanVal) && 
      !cleanVal.includes('GMT')
    ) {
      cleanVal = cleanVal.replace(' ', 'T') + 'Z';
    }
    const d = new Date(cleanVal);
    if (!isNaN(d.getTime())) return d;
  }
  const d = new Date(dateVal);
  return isNaN(d.getTime()) ? null : d;
};

/**
 * Formats a date to IST time string (e.g., "11:34 AM")
 */
export const formatISTTime = (dateVal) => {
  const date = parseToDate(dateVal);
  if (!date) return '';
  return date.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Formats a date to IST full date and time string (e.g., "Jun 4, 2026, 11:34 AM")
 */
export const formatISTDateTime = (dateVal) => {
  const date = parseToDate(dateVal);
  if (!date) return '';
  return date.toLocaleString('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Formats a date to IST date only string (e.g., "Jun 4, 2026")
 */
export const formatISTDate = (dateVal) => {
  const date = parseToDate(dateVal);
  if (!date) return '';
  return date.toLocaleDateString('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};
