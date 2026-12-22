
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  CalendarDays, ClipboardList, Download, RefreshCw,
  Plus, ChevronLeft, ChevronRight, School,
  Pencil, Trash2, Copy, KeyRound, X, ShieldCheck
} from "lucide-react";
import "./style.css";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

const PERIODS = Array.from({ length: 10 }, (_, i) => i + 1);

const ROOMS = [
  "Phòng STEM",
  "Phòng Vật lí",
  "Phòng Hoá học",
  "Phòng Sinh học"
];

const SCHOOL_YEARS = [
  "2024-2025", "2025-2026", "2026-2027",
  "2027-2028", "2028-2029", "2029-2030",
  "2030-2031"
];

const DAYS = [
  "Chủ nhật", "Thứ hai", "Thứ ba",
  "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"
];

const TOKEN_STORAGE = "hbt_booking_manage_tokens";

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
  lesson_title: "",
  equipment_set: ""
};

function createManageToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  let binary = "";
  bytes.forEach(b => binary += String.fromCharCode(b));

  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function readSavedTokens() {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_STORAGE) || "{}");
  } catch {
    return {};
  }
}

function App() {
  const [rows, setRows] = useState([]);
  const [week, setWeek] = useState(iso(mondayOf(todayISO())));
  const [room, setRoom] = useState("Phòng STEM");
  const [schoolYear, setSchoolYear] = useState("2026-2027");
  const [form, setForm] = useState(blank);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("week");
  const [myTeacherName, setMyTeacherName] = useState("");

  const [tokens, setTokens] = useState(readSavedTokens);
  const [editId, setEditId] = useState(null);
  const [editToken, setEditToken] = useState("");
  const [lastCreated, setLastCreated] = useState(null);

  const [recoveryToken, setRecoveryToken] = useState("");
  const [recoveryResult, setRecoveryResult] = useState(null);

  const configured = !!supabase;
  const dates = useMemo(() => weekDates(week), [week]);

  useEffect(() => {
    try {
      localStorage.setItem(TOKEN_STORAGE, JSON.stringify(tokens));
    } catch {
      setNotice("Không thể lưu mã trên trình duyệt. Thầy hãy tải mã về máy để lưu dự phòng.");
    }
  }, [tokens]);

  useEffect(() => {
    if (supabase) refresh();
  }, [week, room, schoolYear]);

  const visibleRows = useMemo(() => {
    if (view !== "mine") return rows;

    const name = myTeacherName.trim().toLowerCase();
    if (!name) return [];

    return rows.filter(
      r => (r.teacher_name || "").trim().toLowerCase() === name
    );
  }, [rows, view, myTeacherName]);

  async function refresh() {
    if (!supabase) return;

    setBusy(true);

    const { data, error } = await supabase
      .from("bookings")
      .select(
        "id, booking_date, period, lesson_title, teacher_name, room_name, equipment_set, school_year"
      )
      .eq("room_name", room)
      .eq("school_year", schoolYear)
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
    setEditId(null);
    setEditToken("");
    setLastCreated(null);

    setForm({
      booking_date: date,
      period,
      teacher_name: form.teacher_name,
      lesson_title: "",
      equipment_set: ""
    });

    setNotice("");

    document.getElementById("booking-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startEdit(row) {
    const token = tokens[row.id];

    if (!token) {
      setNotice("Phiếu này chưa được khôi phục mã quản lý trên thiết bị này.");
      return;
    }

    setEditId(row.id);
    setEditToken(token);
    setLastCreated(null);

    setForm({
      booking_date: row.booking_date,
      period: Number(row.period),
      teacher_name: row.teacher_name || "",
      lesson_title: row.lesson_title || "",
      equipment_set: row.equipment_set || ""
    });

    setNotice("Đang chỉnh sửa phiếu đăng ký.");

    document.getElementById("booking-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditId(null);
    setEditToken("");
    setForm(blank);
    setNotice("Đã hủy thao tác chỉnh sửa.");
  }

  function validateForm() {
    const teacher = form.teacher_name.trim();
    const lesson = form.lesson_title.trim();

    if (!teacher) return "Vui lòng nhập họ và tên giáo viên.";
    if (!lesson) return "Vui lòng nhập tên bài dạy hoặc chủ đề STEM.";

    const d = new Date(form.booking_date + "T12:00:00");

    if (d.getDay() === 0) {
      return "Phòng chỉ nhận đăng ký từ thứ Hai đến thứ Bảy.";
    }

    if (!PERIODS.includes(Number(form.period))) {
      return "Chỉ được đăng ký tiết 1 đến tiết 10.";
    }

    if (!ROOMS.includes(room)) {
      return "Phòng bộ môn không hợp lệ.";
    }

    return "";
  }

  async function save(e) {
    e.preventDefault();
    setNotice("");
    setLastCreated(null);

    const validation = validateForm();

    if (validation) {
      setNotice(validation);
      return;
    }

    setBusy(true);

    const payload = {
      p_booking_date: form.booking_date,
      p_period: Number(form.period),
      p_teacher_name: form.teacher_name.trim(),
      p_lesson_title: form.lesson_title.trim(),
      p_room_name: room,
      p_equipment_set: form.equipment_set.trim(),
      p_school_year: schoolYear
    };

    if (editId) {
      const { data, error } = await supabase.rpc(
        "update_booking_with_token",
        {
          p_id: editId,
          p_manage_token: editToken,
          ...payload
        }
      );

      setBusy(false);

      if (error) {
        setNotice("Không sửa được phiếu: " + error.message);
        return;
      }

      if (data !== true) {
        setNotice("Mã quản lý không hợp lệ hoặc phiếu không còn tồn tại.");
        return;
      }

      setEditId(null);
      setEditToken("");
      setForm({ ...blank, teacher_name: form.teacher_name.trim() });
      setNotice("Đã cập nhật phiếu đăng ký thành công.");
      await refresh();
      return;
    }

    const token = createManageToken();

    const { data, error } = await supabase.rpc(
      "create_booking_with_token",
      {
        ...payload,
        p_manage_token: token
      }
    );

    setBusy(false);

    if (error) {
      if (error.code === "23505") {
        setNotice("Phòng này đã có lịch ở ngày và tiết đã chọn. Vui lòng chọn thời gian khác.");
      } else {
        setNotice("Không lưu được đăng ký: " + error.message);
      }
      return;
    }

    const result = Array.isArray(data) ? data[0] : data;

    if (!result?.id || !result?.manage_token) {
      setNotice("Đăng ký chưa hoàn tất. Thầy vui lòng kiểm tra lại lịch.");
      return;
    }

    const newTokens = {
      ...tokens,
      [result.id]: result.manage_token
    };

    setTokens(newTokens);
    setLastCreated({
      id: result.id,
      token: result.manage_token,
      teacher: form.teacher_name.trim(),
      lesson: form.lesson_title.trim()
    });

    setMyTeacherName(form.teacher_name.trim());
    setView("week");
    setNotice("Đăng ký thành công! Thầy hãy lưu mã quản lý bên dưới.");

    setForm({
      ...blank,
      booking_date: form.booking_date,
      teacher_name: form.teacher_name.trim()
    });

    await refresh();
  }

  async function recoverBooking(e) {
    e.preventDefault();
    setNotice("");
    setRecoveryResult(null);

    const token = recoveryToken.trim();

    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setNotice("Mã quản lý không đúng định dạng. Vui lòng kiểm tra lại.");
      return;
    }

    setBusy(true);

    const { data, error } = await supabase.rpc(
      "get_booking_by_token",
      { p_manage_token: token }
    );

    setBusy(false);

    if (error) {
      setNotice("Không thể kiểm tra mã: " + error.message);
      return;
    }

    const record = Array.isArray(data) ? data[0] : data;

    if (!record?.id) {
      setNotice("Không tìm thấy phiếu phù hợp với mã này.");
      return;
    }

    setTokens(old => ({
      ...old,
      [record.id]: token
    }));

    setRecoveryResult(record);
    setNotice("Khôi phục quyền quản lý thành công!");

    if (
      record.room_name === room &&
      record.school_year === schoolYear &&
      record.booking_date >= dates[0] &&
      record.booking_date <= dates[5]
    ) {
      await refresh();
    }
  }

  async function deleteBooking(row) {
    const token = tokens[row.id];

    if (!token) {
      setNotice("Thầy cần khôi phục mã quản lý trước khi xóa phiếu.");
      return;
    }

    const confirmed = window.confirm(
      `Thầy có chắc muốn xóa lịch của ${row.teacher_name} ngày ${fmt(row.booking_date)}, tiết ${row.period}?`
    );

    if (!confirmed) return;

    setBusy(true);

    const { data, error } = await supabase.rpc(
      "delete_booking_with_token",
      {
        p_id: row.id,
        p_manage_token: token
      }
    );

    setBusy(false);

    if (error) {
      setNotice("Không xóa được phiếu: " + error.message);
      return;
    }

    if (data !== true) {
      setNotice("Mã quản lý không hợp lệ hoặc phiếu không còn tồn tại.");
      return;
    }

    const newTokens = { ...tokens };
    delete newTokens[row.id];
    setTokens(newTokens);

    setNotice("Đã xóa phiếu đăng ký.");
    await refresh();
  }

  async function copyToken(token) {
    try {
      await navigator.clipboard.writeText(token);
      setNotice("Đã sao chép mã quản lý.");
    } catch {
      setNotice("Không sao chép tự động được. Thầy hãy chọn và sao chép mã hiển thị.");
    }
  }

  function downloadToken(item) {
    const content =
`MA QUAN LY PHIEU DANG KY PHONG BO MON
TRUONG THPT HAI BA TRUNG

Giao vien: ${item.teacher || ""}
Noi dung: ${item.lesson || ""}
Ma phieu: ${item.id}

MA QUAN LY:
${item.token}

Luu y: Khong chia se ma nay cho nguoi khac.
Ma nay dung de sua hoac xoa phieu dang ky.
`;

    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Ma_quan_ly_${item.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCSV() {
    const header = [
      "Năm học", "Phòng", "Ngày", "Thứ", "Tiết",
      "Giáo viên", "Tên bài dạy", "Bộ dụng cụ thí nghiệm"
    ];

    const lines = rows.map(r => [
      r.school_year || schoolYear,
      r.room_name || room,
      r.booking_date,
      DAYS[new Date(r.booking_date + "T12:00:00").getDay()],
      r.period,
      r.teacher_name || "",
      r.lesson_title || "",
      r.equipment_set || ""
    ]);

    const csv = [header, ...lines]
      .map(a =>
        a.map(v => `"${String(v ?? "").replaceAll('"', '""')}"`).join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\ufeff" + csv], {
      type: "text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Lich_${room.replaceAll(" ", "_")}_${week}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

<header className="school-header">
  <div className="school-brand">
    <img
      src="/school-logo.jpg"
      alt="Logo THPT Hai Bà Trưng"
      className="school-logo"
    />
    <div className="headcopy">
      <h1>HỆ THỐNG ĐĂNG KÝ PHÒNG BỘ MÔN</h1>
      <p>TRƯỜNG THPT HAI BÀ TRƯNG – THÀNH PHỐ HUẾ</p>
    </div>
  </div>
</header>

<div className="school-banner">
  <img
    src="/school-gate.jpg"
    alt="Cổng trường THPT Hai Bà Trưng"
  />
</div>

        <section className="panel">
          <h2>Chưa cấu hình cơ sở dữ liệu</h2>
          <p>Kiểm tra VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong tệp .env.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">

<header className="school-header">
  <div className="school-brand">
    <img
      src="/school-logo.jpg"
      alt="Logo THPT Hai Bà Trưng"
      className="school-logo"
    />
    <div className="headcopy">
      <h1>HỆ THỐNG ĐĂNG KÝ PHÒNG BỘ MÔN</h1>
      <p>TRƯỜNG THPT HAI BÀ TRƯNG – THÀNH PHỐ HUẾ</p>
    </div>
  </div>
</header>

<div className="school-banner">
  <img
    src="/school-gate.jpg"
    alt="Cổng trường THPT Hai Bà Trưng"
  />
</div>


      <section className="welcome">
        <div>
          <b>Chào mừng thầy cô đến với hệ thống đăng ký phòng bộ môn</b>
          <p>Không cần đăng nhập · Xem lịch sử dụng các phòng</p>
        </div>
      </section>

      <section className="panel selectors">
        <label>
          Năm học
          <select value={schoolYear} onChange={e => setSchoolYear(e.target.value)}>
            {SCHOOL_YEARS.map(y => (
              <option value={y} key={y}>Năm học {y}</option>
            ))}
          </select>
        </label>

        <label>
          Phòng bộ môn
          <select value={room} onChange={e => setRoom(e.target.value)}>
            {ROOMS.map(r => <option value={r} key={r}>{r}</option>)}
          </select>
        </label>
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
            document.getElementById("my-filter")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          <ClipboardList size={16} /> Lịch theo tên giáo viên
        </button>
      </nav>

      {view === "mine" && (
        <section className="panel" id="my-filter">
          <label>
            Nhập họ tên giáo viên để lọc lịch
            <input
              value={myTeacherName}
              onChange={e => setMyTeacherName(e.target.value)}
              placeholder="Nhập họ và tên giáo viên"
            />
          </label>
          <p className="muted">
            Đây là chức năng lọc theo tên, không phải xác thực quyền quản lý.
          </p>
        </section>
      )}

      <section className="panel">
        <div className="room-heading">
          <span className="room-label">{room}</span>
          <span className="year-label">Năm học {schoolYear}</span>
        </div>

        <div className="weekbar">
          <button onClick={prev} aria-label="Tuần trước"><ChevronLeft size={20} /></button>
          <div>
            <b>Tuần bắt đầu {fmt(week)}</b>
            <small>Thứ Hai – Thứ Bảy · 10 tiết</small>
          </div>
          <button onClick={next} aria-label="Tuần sau"><ChevronRight size={20} /></button>
        </div>

        <div className="actions">
          <button className="outline" onClick={() => setWeek(iso(mondayOf(todayISO())))}>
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
          <table className="schedule">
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
                      x => x.booking_date === date && Number(x.period) === p
                    );

                    return (
                      <td key={p}>
                        {r ? (
                          <div className="slot">
                            <b>{r.teacher_name || "Giáo viên"}</b>
                            <span>{r.lesson_title}</span>

                            {r.equipment_set && (
                              <small className="equipment">
                                Dụng cụ: {r.equipment_set}
                              </small>
                            )}

                            {tokens[r.id] && (
                              <div className="slot-tools">
                                <button
                                  type="button"
                                  title="Sửa phiếu"
                                  onClick={() => startEdit(r)}
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  title="Xóa phiếu"
                                  onClick={() => deleteBooking(r)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <button className="empty" onClick={() => openNew(date, p)}>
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
          Ô có thông tin: đã có người đăng ký · Ô trống: có thể đăng ký.
          Phiếu có mã quản lý trên thiết bị sẽ hiện nút sửa/xóa.
        </p>
      </section>

      <section className="panel" id="booking-form">
        <h2>{editId ? "Chỉnh sửa phiếu đăng ký" : "Đăng ký sử dụng phòng"}</h2>

        <div className="selected-info">
          <span>{room}</span>
          <span>Năm học {schoolYear}</span>
        </div>

        <form onSubmit={save}>
          <label>
            Ngày sử dụng
            <input
              type="date"
              min={dates[0]}
              max={dates[5]}
              value={form.booking_date}
              onChange={e => setForm({ ...form, booking_date: e.target.value })}
              required
            />
          </label>

          <label>
            Tiết học
            <select
              value={form.period}
              onChange={e => setForm({ ...form, period: Number(e.target.value) })}
            >
              {PERIODS.map(p => <option value={p} key={p}>Tiết {p}</option>)}
            </select>
          </label>

          <label>
            Họ và tên giáo viên
            <input
              value={form.teacher_name}
              onChange={e => setForm({ ...form, teacher_name: e.target.value })}
              maxLength={120}
              placeholder="Nhập họ và tên giáo viên"
              required
            />
          </label>

          <label>
            Tên bài dạy / Chủ đề STEM
            <input
              value={form.lesson_title}
              onChange={e => setForm({ ...form, lesson_title: e.target.value })}
              maxLength={250}
              placeholder="Ví dụ: Khảo sát định luật Boyle"
              required
            />
          </label>

          <label>
            Bộ dụng cụ thí nghiệm
            <textarea
              value={form.equipment_set}
              onChange={e => setForm({ ...form, equipment_set: e.target.value })}
              maxLength={1000}
              rows={3}
              placeholder="Nhập tên bộ dụng cụ cần sử dụng (nếu có)"
            />
          </label>

          <div className="formbuttons">
            <button className="primary" disabled={busy}>
              {busy ? "Đang xử lý..." : editId ? "Lưu thay đổi" : "Xác nhận đăng ký"}
            </button>

            {editId && (
              <button type="button" className="outline" onClick={cancelEdit}>
                <X size={15} /> Hủy chỉnh sửa
              </button>
            )}
          </div>
        </form>

        {notice && <p className="notice">{notice}</p>}

        {lastCreated && (
          <div className="token-result">
            <h3><ShieldCheck size={18} /> Mã quản lý phiếu vừa tạo</h3>
            <p>Hãy lưu mã này. Thầy cần mã để sửa hoặc xóa phiếu khi đổi máy.</p>
            <textarea readOnly rows={2} value={lastCreated.token} />
            <div className="formbuttons">
              <button type="button" className="primary" onClick={() => copyToken(lastCreated.token)}>
                <Copy size={15} /> Sao chép mã
              </button>
              <button type="button" className="outline" onClick={() => downloadToken(lastCreated)}>
                <Download size={15} /> Tải mã về máy
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        <h2><KeyRound size={18} /> Khôi phục mã quản lý khi đổi máy</h2>
        <p className="muted">
          Nhập mã đã lưu trong tệp dự phòng để lấy lại quyền sửa hoặc xóa phiếu.
        </p>

        <form onSubmit={recoverBooking}>
          <label>
            Mã quản lý
            <textarea
              rows={2}
              value={recoveryToken}
              onChange={e => setRecoveryToken(e.target.value)}
              placeholder="Dán mã quản lý gồm 43 ký tự vào đây"
              required
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Đang kiểm tra..." : "Khôi phục quyền quản lý"}
          </button>
        </form>

        {recoveryResult && (
          <div className="recovery-result">
            <b>Đã khôi phục phiếu:</b>
            <p>{recoveryResult.teacher_name} – {recoveryResult.lesson_title}</p>
            <p>
              {recoveryResult.room_name} · {fmt(recoveryResult.booking_date)}
              · Tiết {recoveryResult.period}
            </p>
            <small>
              Thầy hãy chọn đúng năm học và phòng để tìm phiếu trong lịch.
            </small>
          </div>
        )}
      </section>

      <footer>
        HỆ THỐNG ĐĂNG KÝ PHÒNG BỘ MÔN · THPT HAI BÀ TRƯNG
      </footer>
    </main>
  );
}

createRoot(document.getElementById("app")).render(<App />);
