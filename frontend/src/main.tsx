import { useState, useEffect, useRef, useCallback, FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { sync, dismiss } from './plan.js'
import './styles.css'
import './app.css'

type Row = Record<string, any>
type Call = (path: string, method?: string, data?: Row) => Promise<any>
let token = ''
const request: Call = async (path, method = 'GET', body) => {
  const response = await fetch('/api/v1' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': token,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (response.status === 401 && path != '/me' && path != '/auth/login') location.reload()
  if (!response.ok) throw new Error(data?.message || 'Lỗi ' + response.status)
  if (data?.csrf) token = data.csrf
  return data
}
const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget))
}
const when = (date: string) => (date ? new Date(date).toLocaleString('vi-VN') : '—')
const status: Record<string, string> = {
  PENDING: 'Chờ gửi',
  SENT: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  TIMED_OUT: 'Chưa xác nhận',
  FAILED: 'Thiết bị từ chối',
  PUBACK: 'Broker đã nhận',
  SIMULATOR: 'Sổ giả lập',
  LATE_ACK: 'Phản hồi muộn',
  INVALID_ACK: 'ACK không khớp',
}
const title = (d: Row) => d.name + ' · ' + d.room
const label = (d: Row) =>
  !d.enabled
    ? 'Đã vô hiệu hóa'
    : !d.online
      ? 'Ngoại tuyến'
      : d.kind === 'read'
        ? (d.stale ? 'Số đo cũ · ' : '') + (d.reading || 'Chưa có dữ liệu')
        : d.power
          ? 'Bật' + (d.level || ['tv', 'audio'].includes(d.kind) ? ' · ' + d.level : '')
          : 'Tắt'
const errors = (err: unknown) => (err instanceof Error ? err.message : 'Chưa thể kết nối')
function App() {
  const [me, setMe] = useState<Row | null>(null),
    [home, pick] = useState(''),
    [error, fail] = useState(''),
    [loading, busy] = useState(true)
  function session(data: Row) {
    setMe(data)
    pick(data.homes[0]?.id || '')
  }
  useEffect(() => {
    request('/csrf')
      .then(() => request('/me'))
      .then(session)
      .catch(() => {})
      .finally(() => busy(false))
  }, [])
  async function login(e: FormEvent<HTMLFormElement>) {
    const body = values(e)
    fail('')
    try {
      await request('/csrf')
      session(await request('/auth/login', 'POST', body))
    } catch (ex) {
      fail(errors(ex))
    }
  }
  if (loading) return <main className="wrap">Đang kết nối…</main>
  if (!me)
    return (
      <main className="login">
        <section className="card">
          <div className="brand">
            <span className="logo">
              <svg className="ico">
                <use href="#home" />
              </svg>
            </span>
            SmartNest
          </div>
          <h1>Đăng nhập</h1>
          <p>Điều khiển và theo dõi ngôi nhà của bạn.</p>
          <form onSubmit={login}>
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                defaultValue="owner@nest.local"
              />
            </label>
            <label>
              Mật khẩu
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
            {error && <p role="alert">{error}</p>}
            <button>Vào nhà</button>
          </form>
        </section>
      </main>
    )
  return (
    <>
      <nav>
        <div className="wrap spread">
          <div className="brand">
            <span className="logo">
              <svg className="ico">
                <use href="#home" />
              </svg>
            </span>
            SmartNest
          </div>
          <div className="row">
            <small>{me.email}</small>
            <select aria-label="Chọn nhà" value={home} onChange={(e) => pick(e.target.value)}>
              {me.homes.map((h: Row) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
            <button
              onClick={async () => {
                await request('/auth/logout', 'POST')
                location.reload()
              }}
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </nav>
      {home ? <House key={home} home={home} me={me} /> : <p>Chưa được cấp quyền vào nhà.</p>}
    </>
  )
}
function House({ me, home }: { me: Row; home: string }) {
  const [devices, set] = useState<Row[]>([]),
    [commands, history] = useState<Row[]>([]),
    [rooms, areas] = useState<Row[]>([]),
    [automation, rules] = useState<Row>({ rules: [] })
  const [section, go] = useState('quick'),
    [query, search] = useState(''),
    [error, fail] = useState(''),
    [ws, live] = useState(false)
  const [detail, inspect] = useState<Row | null>(null),
    [filters, filter] = useState(''),
    [role, setRole] = useState(me.homes.find((h: Row) => h.id === home).role)
  const [sessionId] = useState(() => crypto.randomUUID())
  const [chat, say] = useState<Row[]>([]),
    [choices, suggest] = useState<string[]>([]),
    [ai, useAI] = useState(false),
    [waiting, wait] = useState(false)
  const mount = useRef<HTMLDivElement>(null),
    log = useRef<HTMLDivElement>(null),
    serial = useRef(0)
  const api: Call = useCallback(
    (path, method, body) => request('/homes/' + home + path, method, body),
    [home],
  )
  const refresh = useCallback(async () => {
    const seq = ++serial.current
    try {
      const [ds, cs, rs, auto, hs] = await Promise.all([
        api('/devices'),
        api('/commands' + filters),
        api('/rooms'),
        api('/automation'),
        request('/homes'),
      ])
      if (seq !== serial.current) return
      setRole(hs.find((h: Row) => h.id === home)?.role)
      set(ds)
      history(cs)
      areas(rs)
      rules(auto)
    } catch (err) {
      if (seq !== serial.current) return
      if (errors(err) === 'Không tìm thấy') {
        location.reload()
        return
      }
      fail(errors(err))
    }
  }, [api, home, filters])
  async function mutate(path: string, body: Row, method = 'POST') {
    try {
      fail('')
      const result = await api(path, method, body)
      await refresh()
      return result ?? true
    } catch (err) {
      fail(errors(err))
      return null
    }
  }
  useEffect(() => {
    let stopped = false,
      socket: WebSocket,
      timer: number,
      pending = 0
    const connect = () => {
      socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws')
      socket.onopen = () => {
        live(true)
        refresh()
      }
      socket.onmessage = (ev) => {
        if (JSON.parse(ev.data).home === home && !pending)
          pending = window.setTimeout(() => {
            pending = 0
            refresh()
          }, 120)
      }
      socket.onclose = () => {
        live(false)
        if (!stopped) timer = window.setTimeout(connect, 2000)
      }
    }
    connect()
    refresh()
    const poll = window.setInterval(refresh, 5000)
    return () => {
      stopped = true
      clearTimeout(timer)
      clearTimeout(pending)
      clearInterval(poll)
      socket.close()
    }
  }, [refresh])
  const owner = role === 'OWNER',
    can = owner || role === 'MEMBER'
  const map = section === 'quick' || section.startsWith('room:')
  function navigate(key: string) {
    search('')
    go(key)
  }
  function control(d: Row, on: boolean, _mode?: string, _source?: string, level?: number, fault = '') {
    if (!can || !d.online || d.pending || d.kind === 'read') return
    mutate('/devices/' + d.id + '/commands', { power: on, level: level ?? d.level, fault }).then(
      (result) => {
        if (result) say((c) => [...c, { answer: title(d), commandId: result.commandId }])
      },
    )
  }
  useEffect(() => {
    if (!mount.current) return
    const node = document.getElementById('mapMount')!
    mount.current.appendChild(node)
    return () => {
      dismiss()
      document.getElementById('parking')!.appendChild(node)
    }
  }, [])
  useEffect(() => {
    const rows = devices.map((d) => ({
      ...d,
      allowed: can && d.online && d.enabled,
      value: d.kind === 'read' ? d.reading : d.power,
      busy: !!d.pending,
      level: ['light', 'power', 'shade', 'read'].includes(d.kind) ? undefined : d.level,
      outcome: status[commands.find((c) => c.device === d.id)?.status],
    }))
    sync(rows, map ? section : 'all', control, navigate)
  }, [devices, commands, section, can])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [chat, commands.length])
  const visible = devices.filter(
    (d) =>
      (!section.startsWith('room:') || d.room === section.slice(5)) &&
      (title(d) + ' ' + d.aliases)
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replaceAll('đ', 'd')
        .includes(query.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')),
  )
  async function message(text: string, cid?: string) {
    if (!text.trim() || waiting) return
    say((c) => [...c, { mine: true, answer: text }])
    wait(true)
    suggest([])
    const reply = await mutate('/chat/messages', {
      message: text,
      ai,
      sessionId,
      commandId: cid,
      requestKey: crypto.randomUUID(),
    })
    if (reply) {
      say((c) => [...c, reply])
      suggest(reply.choices || [])
    }
    wait(false)
  }
  async function details(id: string) {
    try {
      inspect(await api('/commands/' + id))
      document.getElementById('details')?.scrollIntoView()
    } catch (err) {
      fail(errors(err))
    }
  }
  const sections = [
    ['quick', 'Sơ đồ nhà'],
    ['all', 'Danh sách · ' + devices.length],
    ['rules', 'Tự động hóa'],
    ['history', 'Nhật ký'],
    ['extra', 'Tiện ích'],
    ...(home === 'home-a' ? [['model', 'Nhà 3D']] : []),
    ...(owner ? [['admin', 'Quản lý'], ...(me.demo ? [['lab', 'Thử sự cố']] : [])] : []),
  ]
  const common = { api, mutate, devices, owner, rooms, automation, control, fail }
  return (
    <main className="wrap">
      <div className="intro spread">
        <div>
          <h1>{me.homes.find((h: Row) => h.id === home).name}</h1>
          <p className="sub">
            {rooms.length} khu vực · {devices.filter((d) => d.online).length}/{devices.length} trực tuyến ·{' '}
            {owner ? 'Chủ nhà' : can ? 'Thành viên' : 'Chỉ xem'}
          </p>
        </div>
        <span className="badge">
          <i className="dot" />
          {ws ? 'WebSocket' : 'Đang nối lại'}
        </span>
      </div>
      <div id="catalog" className="row">
        <input
          id="search"
          value={query}
          placeholder="Tìm trong toàn nhà…"
          onChange={(e) => {
            go('all')
            search(e.target.value)
          }}
        />
        <a href="#chat" className="jump">
          Trợ lý
        </a>
      </div>
      <div id="sections">
        {[...sections, ...rooms.map((r) => ['room:' + r.name, r.name])].map(([id, name]) => (
          <button key={id} aria-pressed={section === id} onClick={() => navigate(id)}>
            {name}
          </button>
        ))}
      </div>
      {error && (
        <div role="alert" className="spread error">
          {error}
          <button onClick={() => fail('')}>Đóng</button>
        </div>
      )}
      <div className="layout">
        <section className="card map">
          <div hidden={!map || home !== 'home-a'} ref={mount} />
          {(section === 'all' ||
            section.startsWith('room:') ||
            (section === 'quick' && home !== 'home-a')) && (
            <div className="controls">
              {visible.map((d) => (
                <div className={'tile ' + (d.power ? 'on' : '')} key={d.id}>
                  <button
                    className={'switch ' + (d.power ? 'on' : '')}
                    disabled={!can || !d.online || d.kind === 'read' || !!d.pending}
                    onClick={() => control(d, !d.power)}
                  >
                    <span>
                      <strong>{d.name}</strong>
                      <small>
                        {d.room} · {d.physical ? 'ESP32' : 'Giả lập'}
                      </small>
                      {label(d)} {d.pending ? ' · Đang chờ' : ''}
                      <small>{when(d.sampled || d.seen)}</small>
                    </span>
                    {d.kind !== 'read' && <i className="track" />}
                  </button>
                  {d.power && can && ['dim', 'fan', 'ac', 'tv', 'audio'].includes(d.kind) && (
                    <div className="level">
                      {[-1, 1].map((n) => (
                        <button
                          key={n}
                          disabled={!!d.pending}
                          onClick={() => control(d, true, '', '', d.level + n)}
                        >
                          {n < 0 ? '−' : '+'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {section === 'history' && (
            <>
              <h2>Nhật ký lệnh</h2>
              <form
                className="fields"
                onSubmit={(e) => {
                  const data = values(e)
                  const p = new URLSearchParams()
                  for (const [k, v] of Object.entries(data))
                    if (v)
                      p.set(k, ['from', 'to'].includes(k) ? new Date(String(v)).toISOString() : String(v))
                  filter('?' + p)
                }}
              >
                {['room', 'actor', 'source', 'status', 'device', 'id', 'from', 'to', 'page'].map((k, i) => (
                  <label key={k}>
                    {
                      [
                        'Phòng',
                        'Người gửi',
                        'Nguồn',
                        'Trạng thái',
                        'ID thiết bị',
                        'Mã lệnh',
                        'Từ',
                        'Đến',
                        'Trang từ 0',
                      ][i]
                    }
                    <input name={k} type={['from', 'to'].includes(k) ? 'datetime-local' : 'text'} />
                  </label>
                ))}
                <button>Lọc lịch sử</button>
              </form>
              {commands.map((c) => (
                <button key={c.id} className="record" onClick={() => details(c.id)}>
                  {title(c)} · {status[c.status]}
                  <small>
                    {when(c.issued)} · {c.actor} · {c.source}
                  </small>
                </button>
              ))}
            </>
          )}
          {section === 'extra' && <Extras {...common} chat={chat} message={message} can={can} />}
          {section === 'model' && <Model {...common} can={can} />}
          {section === 'rules' && <Automation {...common} />}
          {owner && section === 'lab' && <Lab {...common} />}
          {owner && section === 'admin' && <Admin {...common} />}
        </section>
        <section id="chat" className="card chat">
          <header className="spread">
            <h2>Trợ lý Nest</h2>
            {me.ai ? (
              <label>
                <input type="checkbox" checked={ai} onChange={(e) => useAI(e.target.checked)} /> Spring AI
              </label>
            ) : (
              <small>Bộ luật tiếng Việt</small>
            )}
          </header>
          <div ref={log} id="messages" role="log">
            <div className="msg">Chọn thiết bị trên sơ đồ hoặc hỏi mình bằng tiếng Việt.</div>
            {chat.map((m, i) => (
              <div key={i} className={'msg ' + (m.mine ? 'mine' : '')}>
                {m.commandId ? String(m.answer).replace(' — đang chờ xác nhận', '') : m.answer}
                {m.commandId && (
                  <button className="inspect" onClick={() => details(m.commandId)}>
                    {status[commands.find((c) => c.id === m.commandId)?.status] || 'Xem lệnh'} ↗
                  </button>
                )}
              </div>
            ))}
            {waiting && <small>Đang xử lý…</small>}
          </div>
          <div id="choices">
            {(choices.length
              ? [...choices, 'Hủy']
              : ['Bật đèn', 'Bật tivi', 'Đèn học 80%', 'Nhiệt độ phòng ngủ', 'Tắt nó đi']
            ).map((x) => (
              <button key={x} onClick={() => message(x)}>
                {x}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              message(String(values(e).text))
              e.currentTarget.reset()
            }}
          >
            <input name="text" placeholder="Nhắn cho Nest…" maxLength={300} required />
            <button disabled={waiting}>Gửi</button>
          </form>
          <button
            onClick={async () => {
              if (await mutate('/chat/messages', {}, 'DELETE')) {
                say([])
                suggest([])
              }
            }}
          >
            Xóa hội thoại
          </button>
        </section>
      </div>
      <div id="details">
        {detail && (
          <section className="card journal">
            <div className="spread">
              <h2>
                {status[detail.status]} · {detail.device}
              </h2>
              <button onClick={() => inspect(null)}>Đóng</button>
            </div>
            <small>{detail.id}</small>
            {detail.events.map((event: Row, i: number) => (
              <p key={i}>
                {when(event.at)} · {status[event.kind] || event.kind} <code>{event.details}</code>
              </p>
            ))}
            <button onClick={() => details(detail.id)}>Cập nhật</button>{' '}
            <button
              onClick={() => {
                message('Giải thích lệnh này', detail.id)
                document.getElementById('chat')?.scrollIntoView()
              }}
            >
              Giải thích trong chat
            </button>
          </section>
        )}
      </div>
      <footer>
        SmartNest · Mạng thử nghiệm ·{' '}
        {devices.some((d) => d.physical) ? 'Có thiết bị ESP32' : 'Java Simulator'}
      </footer>
    </main>
  )
}

type Common = {
  api: Call
  mutate: (p: string, b: Row, m?: string) => Promise<any>
  devices: Row[]
  rooms: Row[]
  owner: boolean
  automation: Row
  control: Function
  fail: (s: string) => void
}
function Admin({ api, mutate, devices, rooms, fail }: Common) {
  const [members, list] = useState<Row[]>([]),
    [id, choose] = useState('')
  const current = devices.find((d) => d.id === id)
  const load = () =>
    api('/members')
      .then(list)
      .catch((err) => fail(errors(err)))
  useEffect(() => {
    load()
  }, [api])
  return (
    <>
      <h2>Quản lý nhà</h2>
      <h3>Thêm phòng</h3>
      <form className="fields" onSubmit={(e) => mutate('/rooms', values(e))}>
        <input name="name" placeholder="Tên phòng" required />
        <button>Tạo phòng</button>
      </form>
      <h3>Thiết bị</h3>
      <select value={id} onChange={(e) => choose(e.target.value)}>
        <option value="">Thêm thiết bị</option>
        {devices.map((d) => (
          <option key={d.id} value={d.id}>
            {title(d)}
          </option>
        ))}
      </select>
      <form
        className="fields"
        key={id}
        onSubmit={async (e) => {
          const data: Row = values(e)
          data.enabled = data.enabled === 'on'
          if (
            current &&
            !data.enabled &&
            !confirm('Vô hiệu hóa thiết bị sẽ chặn cả các quy tắc liên quan. Tiếp tục?')
          )
            return
          await mutate('/devices' + (id ? '/' + id : ''), data, id ? 'PATCH' : 'POST')
        }}
      >
        <label>
          Tên
          <input name="name" required defaultValue={current?.name} />
        </label>
        <label>
          Khu vực
          <select name="room" defaultValue={current?.room}>
            {rooms.map((r) => (
              <option key={r.name}>{r.name}</option>
            ))}
          </select>
        </label>
        {!id && (
          <label>
            Chức năng
            <select name="kind">
              {Object.entries({
                light: 'Đèn',
                dim: 'Đèn chỉnh sáng',
                fan: 'Quạt',
                tv: 'Tivi',
                audio: 'Loa',
                ac: 'Điều hòa',
                shade: 'Rèm',
                power: 'Bật tắt',
                read: 'Chỉ xem',
              }).map(([key, l]) => (
                <option key={key} value={key}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        )}
        {current && (
          <label>
            <input type="checkbox" name="enabled" defaultChecked={current.enabled} /> Cho phép sử dụng
          </label>
        )}
        <button>Lưu thiết bị</button>
      </form>
      <h3>Thành viên</h3>
      {members.map((m) => (
        <p key={m.email}>
          {m.email} · {m.role}
        </p>
      ))}
      <form
        className="fields"
        onSubmit={async (e) => {
          await mutate('/members', values(e), 'PATCH')
          load()
        }}
      >
        <input type="email" placeholder="Email tài khoản có sẵn" required name="email" />
        <select name="role">
          <option>MEMBER</option>
          <option>VIEWER</option>
          <option>OWNER</option>
          <option>REMOVE</option>
        </select>
        <button>Cập nhật quyền</button>
      </form>
    </>
  )
}
function Lab({ devices, control, mutate }: Common) {
  const [id, select] = useState('d1'),
    [sensor, choose] = useState('d23'),
    [v, input] = useState(35)
  const d = devices.find((d) => d.id === id)
  const options = (list: Row[]) =>
    list
      .filter((t) => !t.physical)
      .map((t) => (
        <option key={t.id} value={t.id}>
          {title(t)}
        </option>
      ))
  const mode = (key: string, mode: string) => mutate('/lab/' + key, { mode, value: v })
  return (
    <>
      <h2>Phòng thử nghiệm</h2>
      <p>Chỉ áp dụng cho Java Simulator. Mỗi nút sự cố gửi một lệnh đảo nguồn.</p>
      <div className="fields">
        <select value={id} onChange={(e) => select(e.target.value)}>
          {options(devices.filter((d) => d.kind !== 'read'))}
        </select>
        {d && <strong>{label(d)}</strong>}
        <button onClick={() => mode(id, 'OFFLINE')}>Ngắt thiết bị</button>
        <button onClick={() => mode(id, 'ONLINE')}>Kết nối lại</button>
        {Object.entries({
          DROP_ACK: 'Mất ACK',
          DROP_CMD: 'Mất lệnh',
          REJECT: 'Từ chối',
          LATE: 'ACK muộn',
          WRONG_ID: 'Sai mã',
          WRONG_VALUE: 'Sai giá trị',
          DUPLICATE: 'Gói trùng',
        }).map(([k, x]) => (
          <button
            key={k}
            disabled={!d?.online || !!d?.pending}
            onClick={() => d && control(d, !d.power, '', '', d.level, k)}
          >
            {x}
          </button>
        ))}
      </div>
      <h3>Giả lập số đo</h3>
      <div className="fields">
        <select value={sensor} onChange={(e) => choose(e.target.value)}>
          {options(devices.filter((d) => d.metric))}
        </select>
        <input type="number" value={v} onChange={(e) => input(Number(e.target.value))} />
        <button onClick={() => mode(sensor, 'VALUE')}>Đổi số đo</button>
        <button onClick={() => mode(sensor, 'PAUSE')}>Dừng gửi</button>
        <button onClick={() => mode(sensor, 'RESET')}>Mặc định</button>
      </div>
    </>
  )
}
function Automation({ automation, devices, owner, api, mutate, fail }: Common) {
  const [runs, show] = useState<Row[]>([]),
    [create, toggle] = useState(false)
  const arr: Row[] = create
    ? [...automation.rules, { id: '', high: 32, low: 27, samples: 3, speed: 2, pause: 15 }]
    : automation.rules
  return (
    <>
      <h2>Tự động hóa</h2>
      <p>Tắt quy tắc sẽ giữ nguyên trạng thái quạt. Sau khi bật lại, hệ thống đếm từ mẫu mới.</p>
      <div className="fields">
        <button
          className={automation.enabled ? 'primary' : ''}
          disabled={!owner}
          onClick={() => mutate('/automation', { enabled: !automation.enabled }, 'PATCH')}
        >
          Công tắc tổng · {automation.enabled ? 'Bật' : 'Tắt'}
        </button>
        {owner && <button onClick={() => toggle(!create)}>{create ? 'Hủy' : 'Thêm quy tắc'}</button>}
      </div>
      {arr.map((r) => (
        <div className="rule" key={r.id + ':' + r.version}>
          <h3>
            {devices.find((d) => d.id === r.device)?.name || 'Quạt theo nhiệt độ'} · {r.status}
          </h3>
          <small>
            {r.paused_until && Date.parse(r.paused_until) > Date.now()
              ? 'Ưu tiên tay đến ' + when(r.paused_until)
              : 'Bản ' + (r.version || 'mới')}
          </small>
          <form
            className="fields"
            onSubmit={async (e) => {
              const data: Row = values(e)
              for (const k of ['onAbove', 'offBelow', 'samples', 'fanLevel', 'manualPauseMin'])
                data[k] = Number(data[k])
              data.enabled = data.enabled === 'on'
              data.version = r.version
              if (
                await mutate('/automation/rules' + (r.id ? '/' + r.id : ''), data, r.id ? 'PATCH' : 'POST')
              )
                toggle(false)
            }}
          >
            <label>
              Quạt
              <select name="device" disabled={!owner} defaultValue={r.device}>
                {devices
                  .filter((d) => d.kind === 'fan')
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {title(d)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Cảm biến
              <select name="sensor" disabled={!owner} defaultValue={r.sensor}>
                {devices
                  .filter((d) => d.metric === 'temperature')
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {title(d)}
                    </option>
                  ))}
              </select>
            </label>
            {['onAbove', 'offBelow', 'samples', 'fanLevel', 'manualPauseMin'].map((k, i) => (
              <label key={k}>
                {['Bật trên °C', 'Tắt dưới °C', 'Mẫu liên tiếp', 'Mức quạt', 'Ưu tiên tay (phút)'][i]}
                <input
                  type="number"
                  required
                  disabled={!owner}
                  name={k}
                  defaultValue={r[['high', 'low', 'samples', 'speed', 'pause'][i]]}
                />
              </label>
            ))}
            <label>
              <input type="checkbox" name="enabled" disabled={!owner} defaultChecked={r.enabled} /> Bật quy
              tắc
            </label>
            {owner && <button>Lưu quy tắc</button>}
          </form>
          {r.id && (
            <button
              onClick={() =>
                api('/automation/rules/' + r.id + '/runs')
                  .then(show)
                  .catch((err) => fail(errors(err)))
              }
            >
              Xem 20 lần xét gần nhất
            </button>
          )}
        </div>
      ))}
      {runs.map((r) => (
        <p key={r.id}>
          {when(r.at)} · {r.value ?? '—'}°C · {r.decision} · {r.reason}
        </p>
      ))}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

function Model({ devices, control, can }: Common & { can: boolean }) {
  const host = useRef<HTMLDivElement>(null),
    bridge = useRef<any>(null),
    current = useRef(devices)
  const [slot, choose] = useState<number | null>(null),
    [failed, setError] = useState(false)
  const selected = devices.find((d) => d.slot === slot && slot != null)
  useEffect(() => {
    let mounted = true
    import('./House3D.js')
      .then(({ build }) => {
        if (!mounted) return
        bridge.current = build(host.current, choose)
        bridge.current.update(current.current)
      })
      .catch(() => setError(true))
    return () => {
      mounted = false
      bridge.current?.dispose()
    }
  }, [])
  useEffect(() => {
    current.current = devices
    bridge.current?.update(devices)
  }, [devices])
  return (
    <>
      <h2>Mô hình 3D · 10 khu vực</h2>
      <p className="sub">
        Kéo để xoay, cuộn để phóng to. Chọn chấm tròn để xem thiết bị trước khi điều khiển.
      </p>
      <div
        style={{ height: 'clamp(320px,54vh,650px)', overflow: 'hidden', borderRadius: 16, marginTop: 12 }}
        ref={host}
      >
        {failed && <p>Trình duyệt chưa bật WebGL 2. Hãy mở Sơ đồ nhà để sử dụng bản 2D.</p>}
      </div>
      {selected && (
        <div className="fields">
          <strong>{title(selected)}</strong>
          <span>{label(selected)}</span>
          {can && selected.kind !== 'read' && (
            <button
              disabled={!!selected.pending || !selected.online}
              onClick={() => control(selected, !selected.power)}
            >
              {selected.power ? 'Tắt' : 'Bật'}
            </button>
          )}
        </div>
      )}
    </>
  )
}
function Extras({
  api,
  mutate,
  devices,
  chat,
  message,
  can,
  fail,
}: Common & { chat: Row[]; message: Function; can: boolean }) {
  const [schedules, list] = useState<Row[]>([]),
    [metric, select] = useState(''),
    [points, plot] = useState<Row[]>([])
  const [speech, setSpeech] = useState(''),
    [active, listen] = useState(false)
  const recognition = useRef<any>(null)
  const reload = () =>
    api('/schedules')
      .then(list)
      .catch((err) => fail(errors(err)))
  useEffect(() => {
    reload()
    const timer = setInterval(reload, 5000)
    return () => {
      clearInterval(timer)
      recognition.current?.abort()
      window.speechSynthesis?.cancel()
    }
  }, [api])
  const sensors = devices.filter((d) => d.metric),
    device = metric || sensors[0]?.id
  useEffect(() => {
    let alive = true
    if (device)
      api('/devices/' + device + '/hourly')
        .then((x) => {
          if (alive) plot(x)
        })
        .catch((err) => fail(errors(err)))
    return () => {
      alive = false
    }
  }, [device, api])
  function record() {
    const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!Speech) return fail('Trình duyệt không hỗ trợ nhận giọng nói.')
    if (active) {
      recognition.current?.stop()
      return
    }
    if (
      !confirm(
        'Trình duyệt có thể gửi âm thanh tới nhà cung cấp nhận diện giọng nói. Tiếp tục thu một câu?',
      )
    )
      return
    const r = (recognition.current = new Speech())
    r.lang = 'vi-VN'
    r.continuous = false
    r.onresult = (e: any) => setSpeech(e.results[0][0].transcript)
    r.onend = () => listen(false)
    r.onerror = () => fail('Không nhận được lời nói. Kiểm tra micro và quyền của trình duyệt.')
    r.start()
    listen(true)
  }
  return (
    <>
      <h2>Hẹn giờ một lần</h2>
      {can && (
        <form
          className="fields"
          onSubmit={async (e) => {
            const data = values(e)
            await mutate('/schedules', {
              due: new Date(String(data.due)).toISOString(),
              device: data.device,
              power: data.power === 'on',
            })
            reload()
          }}
        >
          <label>
            Thiết bị
            <select required name="device">
              {devices
                .filter((d) => d.enabled && d.kind !== 'read')
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {title(d)}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Trạng thái
            <select name="power">
              <option value="on">Bật / mở</option>
              <option value="off">Tắt / đóng</option>
            </select>
          </label>
          <label>
            Giờ trên máy
            <input type="datetime-local" required name="due" />
          </label>
          <button>Tạo lịch</button>
        </form>
      )}
      {schedules.map((s) => (
        <p key={s.id}>
          {when(s.due)} · {devices.find((d) => d.id === s.device)?.name} ·{' '}
          {s.requested_power ? 'Bật' : 'Tắt'} · {s.status}{' '}
          {s.status === 'WAITING' && (
            <button
              onClick={async () => {
                await mutate('/schedules/' + s.id, {}, 'DELETE')
                reload()
              }}
            >
              Hủy
            </button>
          )}
        </p>
      ))}
      <h2>Số đo trung bình trong 24 giờ</h2>
      <select value={device || ''} onChange={(e) => select(e.target.value)}>
        {sensors.map((d) => (
          <option key={d.id} value={d.id}>
            {title(d)}
          </option>
        ))}
      </select>
      {!points.length && <p>Chưa có dữ liệu cảm biến.</p>}
      {points.length > 0 && (
        <div className="bars">
          {points.map((p) => (
            <div
              key={p.bucket}
              title={when(p.bucket) + ' · ' + p.samples + ' mẫu · ' + p.min + ' đến ' + p.max}
            >
              <b>{p.mean}</b>
              <i style={{ height: Math.max(3, Math.abs(p.mean) * 1.5) }} />
              <small>{new Date(p.bucket).getHours()}h</small>
            </div>
          ))}
        </div>
      )}
      <small>Mỗi cột là một giờ có dữ liệu. Rê chuột để xem số mẫu và khoảng giá trị.</small>
      <h2>Điều khiển bằng giọng nói</h2>
      <div className="fields">
        <button onClick={record}>{active ? 'Dừng nghe' : 'Nhấn để nói'}</button>
        <input
          value={speech}
          placeholder="Xem lại câu đã nhận"
          onChange={(e) => setSpeech(e.target.value)}
        />
        <button
          disabled={!speech.trim()}
          onClick={() => {
            message(speech)
            setSpeech('')
          }}
        >
          Xác nhận gửi
        </button>
        <button
          disabled={!chat.length || !window.speechSynthesis}
          onClick={() => {
            const text = chat.filter((m) => !m.mine).at(-1)?.answer
            if (text) {
              const voice = new SpeechSynthesisUtterance(text)
              voice.lang = 'vi-VN'
              window.speechSynthesis.speak(voice)
            }
          }}
        >
          Đọc phản hồi cuối
        </button>
      </div>
    </>
  )
}
