import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError, errorMessage } from './api'
import type { Account, Entry, Transfer, TransferInput } from './api'

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
const pageSize = 8

function Brand() {
  return <div className="brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>Mini Banking</div>
}

function Notice({ text, kind = 'error' }: { text: string; kind?: 'error' | 'success' }) {
  return text ? <p className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{text}</p> : null
}

function AuthView({ onLogin, initialError }: { onLogin: (email: string) => void; initialError: string }) {
  const [isRegister, setIsRegister] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const formEmail = String(form.get('email')).trim()
    const formPassword = String(form.get('password'))
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (isRegister) {
        await api.register({
          email: formEmail, password: formPassword, fullName: String(form.get('fullName')).trim(),
          phoneNumber: String(form.get('phoneNumber')).trim(),
        })
        setEmail(formEmail)
        setIsRegister(false)
        setPassword('')
        setMessage('Đã tạo tài khoản. Bạn có thể đăng nhập.')
      } else {
        await api.login(formEmail, formPassword)
        onLogin((await api.me()).email)
      }
    } catch (failure) {
      setError(errorMessage(failure, isRegister ? 'register' : 'login'))
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    setIsRegister(!isRegister)
    setPassword('')
    setError('')
    setMessage('')
  }

  return (
    <main className="auth-shell">
      <section className="auth-cover">
        <Brand />
        <div className="cover-copy">
          <span className="cover-tag"><i /> Môi trường mô phỏng</span>
          <h1>Tài khoản của bạn,<br /> trong tầm tay.</h1>
          <p>Theo dõi số dư, chuyển tiền nội bộ và xem lịch sử giao dịch trên một giao diện.</p>
        </div>
        <div className="cover-rings" aria-hidden="true"><i /><i /><i /></div>
      </section>
      <section className="auth-content" aria-label="Truy cập Mini Banking">
        <form className="auth-form" onSubmit={submit}>
          <h2>{isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
          <p className="muted">{isRegister ? 'Tạo người dùng và tài khoản VND đầu tiên.' : 'Truy cập tài khoản Mini Banking của bạn.'}</p>
          <Notice text={error} />
          <Notice text={message} kind="success" />
          <fieldset disabled={busy}>
            {isRegister && <label>Họ và tên<input name="fullName" autoComplete="name" maxLength={150} required /></label>}
            <label>Email<input name="email" type="email" autoComplete="username" value={email}
              onChange={e => setEmail(e.target.value)} maxLength={255} placeholder="ban@example.com" required /></label>
            {isRegister && <label>Số điện thoại<input name="phoneNumber" type="tel" autoComplete="tel"
              pattern="0[0-9]{9}" maxLength={10} placeholder="09xxxxxxxx" required /></label>}
            <label>Mật khẩu<input name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password} onChange={e => setPassword(e.target.value)} minLength={isRegister ? 8 : undefined} required /></label>
            <button className="primary" type="submit">{busy ? 'Đang xử lý…' : isRegister ? 'Đăng ký' : 'Đăng nhập'}</button>
          </fieldset>
          <p className="auth-switch">{isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <button className="text-button" type="button" disabled={busy} onClick={switchMode}>
              {isRegister ? 'Đăng nhập' : 'Đăng ký'}
            </button>
          </p>
        </form>
      </section>
    </main>
  )
}

type View = 'overview' | 'transfer' | 'history' | 'topup'
const navigation = [
  { id: 'overview', icon: '◫', label: 'Tổng quan' },
  { id: 'transfer', icon: '⇄', label: 'Chuyển tiền' },
  { id: 'history', icon: '≡', label: 'Lịch sử' },
  { id: 'topup', icon: '+', label: 'Nạp tiền demo' },
] as const

function History({ account, revision, expanded, onError }: {
  account: Account; revision: number; expanded: boolean; onError: (error: unknown) => void
}) {
  const [page, setPage] = useState(0)
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<Transfer | null>(null)
  const [opening, setOpening] = useState(false)

  useEffect(() => {
    let mounted = true
    api.entries(account.id, page, pageSize).then(data => {
      if (mounted) { setEntries(data); setLoading(false) }
    }).catch(failure => {
      if (mounted) { onError(failure); setError(errorMessage(failure)); setLoading(false) }
    })
    return () => { mounted = false }
  }, [account.id, page, revision, onError])

  function showPage(next: number) {
    setLoading(true)
    setError('')
    setDetail(null)
    setPage(next)
  }

  async function openDetail(id: string) {
    setOpening(true)
    setError('')
    try { setDetail(await api.transferDetail(id)) }
    catch (failure) { onError(failure); setError(errorMessage(failure)) }
    finally { setOpening(false) }
  }

  // Both views use a fixed API page size. Show a compact subset in the overview.
  const visible = expanded ? entries : entries.slice(0, 5)
  return <section className="panel history">
    <div className="panel-title"><div><h2>{expanded ? 'Lịch sử giao dịch' : 'Giao dịch gần đây'}</h2>
      <p className="muted">Tài khoản {account.accountNumber}</p></div></div>
    <Notice text={error} />
    {loading ? <p className="empty" role="status">Đang tải giao dịch…</p>
      : !visible.length ? <p className="empty">Tài khoản chưa có giao dịch.</p>
      : <ul className="entries">{visible.map(entry => {
        const incoming = entry.direction === 'CREDIT'
        const id = entry.transferId
        return <li key={entry.id}>
          <span className={`entry-icon ${incoming ? 'incoming' : 'outgoing'}`} aria-hidden="true">{entry.topUpId ? '+' : '⇄'}</span>
          <div className="entry-info">
            {id ? <button className="entry-link" disabled={opening} onClick={() => void openDetail(id)}>
              {incoming ? 'Nhận tiền' : 'Chuyển tiền'}
            </button> : <strong>Nạp tiền mô phỏng</strong>}
            <time dateTime={entry.createdAt}>{dateTime.format(new Date(entry.createdAt))}</time>
          </div>
          <strong className={incoming ? 'amount incoming-text' : 'amount'}>{incoming ? '+' : '−'}{money.format(entry.amount)}</strong>
        </li>
      })}</ul>}
    {expanded && <div className="pagination">
      <button className="secondary" disabled={page === 0 || loading} onClick={() => showPage(page - 1)}>Trang trước</button>
      <span>Trang {page + 1}</span>
      <button className="secondary" disabled={entries.length < pageSize || loading} onClick={() => showPage(page + 1)}>Trang sau</button>
    </div>}
    {detail && <div className="detail">
      <div className="section-row"><h3>Chi tiết chuyển tiền</h3><button className="text-button" onClick={() => setDetail(null)}>Đóng</button></div>
      <dl><dt>Mã giao dịch</dt><dd>{detail.id}</dd><dt>Số tiền</dt><dd>{money.format(detail.amount)}</dd>
        <dt>Thời gian</dt><dd>{dateTime.format(new Date(detail.createdAt))}</dd></dl>
    </div>}
  </section>
}

function Dashboard({ email, onExit }: { email: string; onExit: (reason?: string) => void }) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [selected, setSelected] = useState('')
  const [view, setView] = useState<View>('overview')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [topUpAmount, setTopUpAmount] = useState('')
  const [draft, setDraft] = useState<TransferInput | null>(null)
  const pendingTransfers = useRef(new Map<string, string>())
  const account = accounts.find(item => item.id === selected)

  const sessionError = useCallback((failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 401) onExit(errorMessage(failure))
  }, [onExit])

  useEffect(() => {
    let mounted = true
    api.accounts().then(data => {
      if (mounted) { setAccounts(data); setSelected(data[0]?.id ?? ''); setLoading(false) }
    }).catch(failure => {
      if (mounted) { sessionError(failure); setError(errorMessage(failure)); setLoading(false) }
    })
    return () => { mounted = false }
  }, [sessionError])

  function navigate(next: View) {
    setView(next)
    setError('')
    setNotice('')
    setDraft(null)
  }

  async function refresh() {
    try { setAccounts(await api.accounts()) }
    catch (failure) { sessionError(failure); setError('Đã xử lý yêu cầu nhưng chưa tải lại được số dư.') }
    finally { setRevision(value => value + 1) }
  }

  function prepareTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = Number(amount)
    if (!account || !Number.isSafeInteger(value) || value < 1) { setError('Nhập số tiền nguyên dương hợp lệ.'); return }
    if (recipient.trim() === account.accountNumber) { setError('Chọn số tài khoản nhận khác tài khoản nguồn.'); return }
    if (!recipient.trim()) { setError('Nhập số tài khoản nhận.'); return }
    setError('')
    setNotice('')
    setDraft({ fromAccountId: account.id, toAccountNumber: recipient.trim(), amount: value })
  }

  async function confirmTransfer() {
    if (!draft || busy) return
    const signature = JSON.stringify(draft)
    const key = pendingTransfers.current.get(signature) ?? crypto.randomUUID()
    pendingTransfers.current.set(signature, key)
    setBusy(true)
    setError('')
    try {
      const transfer = await api.transfer(draft, key)
      pendingTransfers.current.delete(signature)
      setDraft(null)
      setRecipient('')
      setAmount('')
      setNotice(`Đã chuyển ${money.format(transfer.amount)}. Mã giao dịch ${transfer.id}.`)
      await refresh()
    } catch (failure) {
      sessionError(failure)
      setError(errorMessage(failure, 'transfer'))
    } finally { setBusy(false) }
  }

  async function topUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!account) return
    const value = Number(topUpAmount)
    if (!Number.isSafeInteger(value) || value < 1 || value > 10_000_000) {
      setError('Nhập số tiền nguyên từ 1 đến 10.000.000 đồng.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api.topUp(account.id, value)
      setTopUpAmount('')
      setNotice(`Đã nạp ${money.format(value)} tiền mô phỏng.`)
      await refresh()
    } catch (failure) { sessionError(failure); setError(errorMessage(failure, 'topUp')) }
    finally { setBusy(false) }
  }

  async function openAccount() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const created = await api.open()
      setAccounts(current => [...current, created])
      setSelected(created.id)
      setNotice('Đã mở tài khoản VND mới.')
    } catch (failure) { sessionError(failure); setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  async function logout() {
    setBusy(true)
    setError('')
    try { await api.logout(); onExit() }
    catch (failure) { sessionError(failure); setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <div className="dashboard">
    <aside className="rail">
      <Brand />
      <nav aria-label="Điều hướng">{navigation.map(item =>
        <button key={item.id} className={view === item.id ? 'nav-link active' : 'nav-link'}
          aria-current={view === item.id ? 'page' : undefined} disabled={busy} onClick={() => navigate(item.id)}>
          <span aria-hidden="true">{item.icon}</span>{item.label}
        </button>)}</nav>
      <div className="rail-footer"><span className="avatar" aria-hidden="true">{email.charAt(0).toUpperCase()}</span>
        <div className="identity"><span title={email}>{email}</span>
          <button type="button" disabled={busy} onClick={() => void logout()}>Đăng xuất</button></div></div>
    </aside>
    <main className="workspace">
      <header className="page-header"><h1>{navigation.find(item => item.id === view)?.label}</h1>
        <span className="demo-tag"><i /> Tiền mô phỏng</span></header>
      <Notice text={error} />
      <Notice text={notice} kind="success" />
      {loading ? <p className="panel" role="status">Đang tải tài khoản…</p> : <>
        {accounts.length > 0 && <label className="account-picker">Tài khoản đang xem
          <select value={selected} disabled={busy} onChange={e => {
            setSelected(e.target.value); setDraft(null); setError(''); setNotice('')
          }}>
            {accounts.map(item => <option key={item.id} value={item.id}>{item.accountNumber} · {item.currency}</option>)}
          </select>
        </label>}
        {view === 'overview' && <div className="overview">
          <div className="balance-card">
            <div className="balance-top"><span>Số dư khả dụng</span><span>VND</span></div>
            <strong className="balance">{account ? money.format(account.balance) : '—'}</strong>
            <div className="balance-bottom"><div><span>Số tài khoản</span><strong>{account?.accountNumber ?? '—'}</strong></div>
              <span className="card-chip" aria-hidden="true"><i /><i /></span></div>
          </div>
          <section className="panel quick-actions"><h2>Thao tác nhanh</h2>
            <button className="quick" disabled={!account || busy} onClick={() => navigate('transfer')}><span aria-hidden="true">⇄</span>Chuyển tiền</button>
            <button className="quick" disabled={!account || busy} onClick={() => navigate('topup')}><span aria-hidden="true">+</span>Nạp tiền demo</button>
            <button className="quick" disabled={busy} onClick={() => void openAccount()}><span aria-hidden="true">◫</span>Mở thêm tài khoản</button>
          </section>
        </div>}
        {account && (view === 'overview' || view === 'history') &&
          <History key={`${account.id}-${view}-${revision}`} account={account} revision={revision}
            expanded={view === 'history'} onError={sessionError} />}
        {account && view === 'transfer' && <section className="panel operation">
          <h2>{draft ? 'Xác nhận chuyển tiền' : 'Thông tin chuyển tiền'}</h2>
          {draft ? <><dl><dt>Tài khoản nguồn</dt><dd>{account.accountNumber}</dd><dt>Tài khoản nhận</dt><dd>{draft.toAccountNumber}</dd>
            <dt>Số tiền</dt><dd>{money.format(draft.amount)}</dd></dl>
            <div className="button-row"><button className="secondary" disabled={busy} onClick={() => {setDraft(null);setError('')}}>Chỉnh sửa</button>
              <button className="primary" disabled={busy} onClick={() => void confirmTransfer()}>{busy ? 'Đang gửi…' : 'Xác nhận chuyển'}</button></div>
          </> : <form onSubmit={prepareTransfer}>
            <p className="muted">Số dư khả dụng {money.format(account.balance)}</p>
            <label>Số tài khoản nhận<input value={recipient} onChange={e => setRecipient(e.target.value)}
              inputMode="numeric" maxLength={30} placeholder="Nhập số tài khoản" required /></label>
            <label>Số tiền (VND)<input type="number" min="1" step="1" value={amount} onChange={e => setAmount(e.target.value)}
              placeholder="0" required /></label>
            <button className="primary">Kiểm tra giao dịch</button>
          </form>}
        </section>}
        {account && view === 'topup' && <section className="panel operation">
          <h2>Nạp tiền mô phỏng</h2>
          <p className="muted">Tối đa 10.000.000 đồng mỗi lần nạp.</p>
          <form onSubmit={topUp}><label>Số tiền (VND)<input type="number" min="1" max="10000000" step="1"
            value={topUpAmount} onChange={e => setTopUpAmount(e.target.value)} disabled={busy} required /></label>
            <button className="primary" disabled={busy}>{busy ? 'Đang nạp…' : 'Nạp tiền'}</button></form>
        </section>}
        {!account && view !== 'overview' && <p className="panel">Bạn cần mở hoặc chọn một tài khoản.</p>}
      </>}
    </main>
  </div>
}

export default function App() {
  const [email, setEmail] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const [initialError, setInitialError] = useState('')
  const exit = useCallback((reason = '') => { setInitialError(reason); setEmail(null) }, [])
  useEffect(() => {
    let mounted = true
    api.me().then(user => { if (mounted) setEmail(user.email) })
      .catch(error => {
        if (mounted && !(error instanceof ApiError && error.status === 401)) setInitialError(errorMessage(error))
      }).finally(() => { if (mounted) setChecking(false) })
    return () => { mounted = false }
  }, [])

  if (checking) return <main className="app-loading" role="status">Đang mở Mini Banking…</main>
  if (!email) return <AuthView initialError={initialError} onLogin={setEmail} />
  return <Dashboard email={email} onExit={exit} />
}
