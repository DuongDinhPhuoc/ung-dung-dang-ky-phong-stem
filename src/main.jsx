
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  CalendarDays, ClipboardList, Download, RefreshCw,
  Plus, ShieldCheck
} from "lucide-react";
import "./style.css";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

const PERIODS = [1, 2, 3, 4, 5];

const DAYS = [
  "Chủ nhật", "Thứ hai", "Thứ ba",
  "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"
];

const todayISO = () =>
  new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh"
  });

const mondayOf = (date) => {
  const d = new Date(date + "T12:00:00");
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d;
};

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const fmt = (s) =>
  new Date(s + "T12:00:00").toLocaleDateString("vi-VN");

const weekDates = (base) =>
  Array.from({ length: 6 }, (_, i) => {
    const d = mondayOf(base);
    d.setDate(d.getDate() + i);
    return iso(d);
  });

const blank = {
  booking_date: todayISO(),
  period: 1,
  teacher_name: "",
  lesson_title: ""
};

function App() {
  const [rows, setRows] = useState([]);
  const [week, setWeek] = useState(iso(mondayOf(todayISO())));
  const [form, setForm] = useState(blank);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("week");
  const [myTeacherName, setMyTeacherName] = useState("");

  const configured = !!supabase;
  const dates = useMemo(() => weekDates(week), [week]);

  const visibleRows = useMemo(() => {
    if (view !== "mine" || !myTeacherName.trim()) return rows;

    return rows.filter(
      r =>
        (r.teacher_name || "").trim().toLowerCase() ===
        myTeacherName.trim().toLowerCase()
    );
  }, [rows, view, myTeacherName]);

  useEffect(() => {
    if (supabase) refresh();
  }, [week]);

  async function refresh() {
    if (!supabase) return;

    setBusy(true);
    setNotice("");

    const { data, error } = await supabase
      .from("bookings")
      .select("id, booking_date, period, lesson_title, teacher_name")
      .gte("booking_date", dates[0])
      .lte("booking_date", dates[5])
      .order("booking_date")
      .order("period");

    if (error) {
      setNotice("Không tải được lịch: " + error.message);
    } else {
      setRows(data || []);
    }

    setBusy(false);
  }

  function openNew(date, period) {
    setForm({
      booking_date: date,
      period,
      teacher_name: form.teacher_name,
      lesson_title: ""
    });
    setNotice("");

    document
      .getElementById("booking-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save(e) {
    e.preventDefault();
    setNotice("");

    const teacher = form.teacher_name.trim();
    const lesson = form.lesson_title.trim();

    if (!teacher) {
      setNotice("Vui lòng nhập họ và tên giáo viên.");
      return;
    }

    if (!lesson) {
      setNotice("Vui lòng nhập tên bài dạy hoặc chủ đề STEM.");
      return;
    }

    const d = new Date(form.booking_date + "T12:00:00");

    if (d.getDay() === 0) {
      setNotice("Phòng chỉ nhận đăng ký từ thứ Hai đến thứ Bảy.");
      return;
    }

    if (!PERIODS.includes(Number(form.period))) {
      setNotice("Chỉ được đăng ký tiết 1 đến tiết 5.");
      return;
    }

    setBusy(true);

    const payload = {
      booking_date: form.booking_date,
      period: Number(form.period),
      teacher_name: teacher,
      lesson_title: lesson
    };

    const { error } = await supabase
      .from("bookings")
      .insert(payload);

    setBusy(false);

    if (error) {
      if (error.code === "23505") {
        setNotice("Tiết này đã có giáo viên đăng ký. Vui lòng chọn tiết khác.");
      } else {
        setNotice("Không lưu được đăng ký: " + error.message);
      }
      return;
    }

    setMyTeacherName(teacher);
    setNotice("Đăng ký thành công!");
    setForm({
      ...blank,
      booking_date: form.booking_date,
      teacher_name: teacher
    });

    await refresh();
  }

  function exportCSV() {
    const header = [
      "Ngày", "Thứ", "Tiết",
      "Giáo viên", "Tên bài dạy/Chủ đề STEM"
    ];

    const lines = rows.map(r => [
      r.booking_date,
      DAYS[new Date(r.booking_date + "T12:00:00").getDay()],
      r.period,
      r.teacher_name || "",
      r.lesson_title || ""
    ]);

    const csv = [header, ...lines]
      .map(a =>
        a.map(v =>
          `"${String(v ?? "").replaceAll('"', '""')}"`
        ).join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\ufeff" + csv], {
      type: "text/csv;charset=utf-8"
    });

    const a = document.createElement("a");
    a.href = globalThis.URL.createObjectURL(blob);
    a.download = `Lich_phong_STEM_${week}.csv`;
    a.click();
    globalThis.URL.revokeObjectURL(a.href);
  }

  const prev = () => {
    const d = new Date(week + "T12:00:00");
    d.setDate(d.getDate() - 7);
    setWeek(iso(d));
  };

  const next = () => {
    const d = new Date(week + "T12:00:00");
    d.setDate(d.getDate() + 7);
    setWeek(iso(d));
  };

  if (!configured) {
    return (
      <main className="shell">
        <header>
          <div className="brand">STEM</div>
          <div>
            <h1>Phòng thực hành STEM</h1>
            <p>Tổ chuyên môn Vật lí – Công nghệ</p>
          </div>
        </header>
        <section className="panel">
          <h2>Chưa cấu hình cơ sở dữ liệu</h2>
          <p>
            Kiểm tra VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY
            trong tệp .env.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <header>
        <div className="brand">STEM</div>
        <div className="headcopy">
          <h1>Phòng thực hành STEM</h1>
          <p>Tổ chuyên môn Vật lí – Công nghệ</p>
        </div>
      </header>

      <section className="welcome">
        <div>
          <b>Chào mừng thầy cô đến với phòng thực hành STEM</b>
          <p>Không cần đăng nhập · Có thể xem lịch toàn tổ</p>
        </div>
      </section>

      <nav>
        <button
          className={view === "week" ? "active" : ""}
          onClick={() => setView("week")}
        >
          <CalendarDays size={16} /> Lịch tuần
        </button>

        <button
          className={view === "mine" ? "active" : ""}
          onClick={() => {
            setView("mine");
            document
              .getElementById("booking-form")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          <ClipboardList size={16} /> Lịch của tôi
        </button>
      </nav>

      <section className="panel">
        <div className="weekbar">
          <button onClick={prev}>‹</button>
          <div>
            <b>Tuần bắt đầu {fmt(week)}</b>
            <small>Thứ Hai – Thứ Bảy · Tiết 1–5</small>
          </div>
          <button onClick={next}>›</button>
        </div>

        <div className="actions">
          <button
            className="outline"
            onClick={() => setWeek(iso(mondayOf(todayISO())))}
          >
            Tuần hiện tại
          </button>

          <button className="outline" onClick={refresh} disabled={busy}>
            <RefreshCw size={14} /> Làm mới
          </button>

          <button className="outline" onClick={exportCSV}>
            <Download size={14} /> Xuất Excel/CSV
          </button>
        </div>

        {busy && <p className="muted">Đang tải dữ liệu...</p>}

        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Ngày</th>
                {PERIODS.map(p => <th key={p}>Tiết {p}</th>)}
              </tr>
            </thead>

            <tbody>
              {dates.map(date => (
                <tr key={date}>
                  <th className="datecell">
                    {DAYS[new Date(date + "T12:00:00").getDay()]}
                    <small>{fmt(date)}</small>
                  </th>

                  {PERIODS.map(p => {
                    const r = visibleRows.find(
                      x => x.booking_date === date && x.period === p
                    );

                    return (
                      <td key={p}>
                        {r ? (
                          <div className="slot">
                            <b>{r.teacher_name || "Giáo viên"}</b>
                            <span>{r.lesson_title}</span>
                          </div>
                        ) : (
                          <button
                            className="empty"
                            onClick={() => openNew(date, p)}
                          >
                            <Plus size={14} />
                            <span>Đăng ký</span>
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="legend">
          Ô có thông tin: đã có người đăng ký · Ô trống: có thể đăng ký
        </p>
      </section>

      <section className="panel" id="booking-form">
        <h2>Đăng ký sử dụng phòng</h2>

        <form onSubmit={save}>
          <label>
            Ngày sử dụng
            <input
              type="date"
              min={dates[0]}
              max={dates[5]}
              value={form.booking_date}
              onChange={e =>
                setForm({ ...form, booking_date: e.target.value })
              }
              required
            />
          </label>

          <label>
            Tiết học
            <select
              value={form.period}
              onChange={e =>
                setForm({ ...form, period: Number(e.target.value) })
              }
            >
              {PERIODS.map(p => (
                <option value={p} key={p}>Tiết {p}</option>
              ))}
            </select>
          </label>

          <label>
            Họ và tên giáo viên
            <input
              value={form.teacher_name}
              onChange={e =>
                setForm({ ...form, teacher_name: e.target.value })
              }
              maxLength={120}
              placeholder="Nhập họ và tên giáo viên"
              required
            />
          </label>

          <label>
            Tên bài dạy / Chủ đề STEM
            <input
              value={form.lesson_title}
              onChange={e =>
                setForm({ ...form, lesson_title: e.target.value })
              }
              maxLength={250}
              placeholder="Ví dụ: Khảo sát định luật Boyle"
              required
            />
          </label>

          <div className="formbuttons">
            <button className="primary" disabled={busy}>
              {busy ? "Đang xử lý..." : "Xác nhận đăng ký"}
            </button>
          </div>
        </form>

        {notice && <p className="notice">{notice}</p>}
      </section>

      <footer>
        Phòng thực hành STEM · Dữ liệu dùng chung của tổ chuyên môn
      </footer>
    </main>
  );
}

createRoot(document.getElementById("app")).render(<App />);
