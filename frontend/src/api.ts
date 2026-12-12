export type Account = { id: string; accountNumber: string; balance: number; currency: string }
export type Entry = {
  id: string
  transferId: string | null
  topUpId: string | null
  direction: 'DEBIT' | 'CREDIT'
  amount: number
  createdAt: string
}
export type TransferInput = { fromAccountId: string; toAccountNumber: string; amount: number }
export type Transfer = Omit<TransferInput, 'toAccountNumber'> & { id: string; toAccountId: string; createdAt: string }
export type Registration = { email: string; fullName: string; phoneNumber: string; password: string }

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/api' + path, { ...options, credentials: 'same-origin', cache: 'no-store' })
  const content = response.headers.get('content-type')
  const data = content?.includes('json') ? await response.json() : undefined
  if (!response.ok) {
    throw new ApiError(response.status, data?.detail || data?.message || '')
  }
  if (response.redirected || content?.includes('text/html')) {
    throw new Error('Không nhận được phản hồi từ API Mini Banking.')
  }
  return data as T
}

let csrfToken: string | undefined

async function csrf() {
  if (!csrfToken) {
    csrfToken = (await request<{token: string}>('/csrf')).token
  }
  return csrfToken
}

async function post<T>(path: string, body?: object | URLSearchParams, key?: string): Promise<T> {
  const headers: Record<string, string> = { 'X-CSRF-TOKEN': await csrf() }
  if (key) headers['Idempotency-Key'] = key
  const form = body instanceof URLSearchParams
  if (body && !form) headers['Content-Type'] = 'application/json'
  try {
    return await request<T>(path, {
      method: 'POST',
      headers,
      body: form ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 401)) csrfToken = undefined
    throw error
  }
}

export const api = {
  me: () => request<{email: string}>('/auth/me'),
  register: (payload: Registration) => post('/auth/register', payload),
  async login(email: string, password: string) {
    const result = await post<{token: string} | undefined>('/auth/login',
      new URLSearchParams({ username: email, password }))
    // The backend may return an empty 200. Load the session token on the next write in that case.
    csrfToken = result?.token
  },
  async logout() {
    await post('/auth/logout')
    csrfToken = undefined
  },
  accounts: () => request<Account[]>('/accounts'),
  open: () => post<Account>('/accounts'),
  entries: (id: string, page: number, size: number) => request<Entry[]>(`/accounts/${id}/entries?page=${page}&size=${size}`),
  topUp: (accountId: string, amount: number) => post('/demo/top-ups', { accountId, amount }),
  transfer: (payload: TransferInput, key: string) => post<Transfer>('/transfers', payload, key),
  transferDetail: (id: string) => request<Transfer>(`/transfers/${id}`),
}

export function errorMessage(error: unknown, context?: 'login' | 'topUp' | 'register' | 'transfer') {
  if (!(error instanceof ApiError)) return 'Không kết nối được với máy chủ. Vui lòng thử lại.'
  if (error.status === 401) return context === 'login'
    ? 'Email hoặc mật khẩu không đúng.' : 'Phiên đã hết hạn. Vui lòng đăng nhập lại.'
  if (error.status === 403) return 'Máy chủ từ chối yêu cầu. Hãy thử lại để lấy mã bảo vệ mới.'
  if (error.message) return error.message
  if (error.status === 400) return 'Dữ liệu chưa hợp lệ. Hãy kiểm tra lại các trường.'
  if (error.status === 404) return context === 'topUp'
    ? 'Nạp tiền mô phỏng cần backend chạy với profile demo.'
    : 'Không tìm thấy tài khoản hoặc giao dịch.'
  if (error.status === 409) return context === 'register'
    ? 'Email hoặc số điện thoại đã được sử dụng.' : 'Yêu cầu trùng với một giao dịch khác.'
  if (error.status === 422) return 'Không thể thực hiện giao dịch. Hãy kiểm tra số dư và số tiền.'
  return 'Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.'
}
