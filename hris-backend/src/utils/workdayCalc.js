/**
 * Shared global workday, local date (WIB-safe), holiday, and settings helpers
 * so Attendance, Pengajuan, KPI, Payroll, and Reports share one exact formula.
 */

const formatLocalDate = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getHolidayMap = async (connection, year) => {
  const map = new Map();
  try {
    const [rows] = year
      ? await connection.execute(
          'SELECT DATE_FORMAT(holiday_date, "%Y-%m-%d") AS holiday_date, name FROM national_holidays WHERE YEAR(holiday_date) = ?',
          [year]
        )
      : await connection.execute(
          'SELECT DATE_FORMAT(holiday_date, "%Y-%m-%d") AS holiday_date, name FROM national_holidays'
        );
    for (const r of rows) {
      map.set(r.holiday_date, r.name);
    }
  } catch (err) {
    // Table may not exist yet on very first boot
  }
  return map;
};

const countWorkdaysBetween = (startDate, endDate, holidayMap = new Map()) => {
  let count = 0;
  const cur = new Date(startDate);
  const end = new Date(endDate);
  cur.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  if (Number.isNaN(cur.getTime()) || Number.isNaN(end.getTime())) return 0;

  while (cur <= end) {
    const dayOfWeek = cur.getDay();
    const key = formatLocalDate(cur);
    if (dayOfWeek !== 0 && dayOfWeek !== 6 && !holidayMap.has(key)) {
      count++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  return count;
};

const getMonthWorkdayMeta = async (connection, month, year) => {
  const holidayMap = await getHolidayMap(connection, year);
  const today = new Date();
  const isCurrentMonth = today.getMonth() + 1 === month && today.getFullYear() === year;
  const totalDays = new Date(year, month, 0).getDate();
  const elapsedLastDay = isCurrentMonth ? today.getDate() : totalDays;

  let workdaysInMonth = 0;
  let workdaysElapsed = 0;
  const holidaysInMonth = [];

  for (let d = 1; d <= totalDays; d++) {
    const dt = new Date(year, month - 1, d);
    const key = formatLocalDate(dt);
    const dow = dt.getDay();
    const isWeekday = dow !== 0 && dow !== 6;

    if (holidayMap.has(key)) {
      holidaysInMonth.push({ date: key, name: holidayMap.get(key), is_weekday: isWeekday });
    }
    if (isWeekday && !holidayMap.has(key)) {
      workdaysInMonth++;
      if (d <= elapsedLastDay) workdaysElapsed++;
    }
  }

  return {
    workdays_in_month: Math.max(1, workdaysInMonth),
    workdays_elapsed: Math.max(1, workdaysElapsed),
    holidays_in_month: holidaysInMonth.length,
    holiday_list: holidaysInMonth,
    holiday_map: holidayMap,
  };
};

async function getGlobalSettings(connection) {
  const [rows] = await connection.execute('SELECT * FROM payroll_settings WHERE id = 1');
  if (rows.length > 0) return rows[0];
  return {
    overtime_divisor: 173,
    overtime_multiplier: 1.5,
    kpi_grade_a_pct: 15,
    kpi_grade_b_pct: 10,
    kpi_grade_c_pct: 5,
    kpi_grade_d_pct: 0,
    transport_per_day: 20000,
    comm_allowance: 1000000,
    work_start_time: '08:15:00',
    office_lat: -6.58297431,
    office_lng: 106.77954989,
    office_radius_m: 100,
  };
}

module.exports = {
  formatLocalDate,
  getHolidayMap,
  countWorkdaysBetween,
  getMonthWorkdayMeta,
  getGlobalSettings,
};
