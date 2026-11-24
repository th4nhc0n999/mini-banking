import { useEffect, useState } from 'react'

function App() {
  const [status, setStatus] = useState('Đang kiểm tra API...')

  useEffect(() => {
    fetch('/api/health')
      .then((response) => {
        if (!response.ok) throw new Error('API chưa sẵn sàng')
        return response.json() as Promise<{ status: string }>
      })
      .then((data) => setStatus(data.status === 'ok' ? 'API đã kết nối' : 'API chưa sẵn sàng'))
      .catch(() => setStatus('API chưa sẵn sàng'))
  }, [])

  return (
    <main>
      <div className="card">
        <span className="eyebrow">Personal project</span>
        <h1>Mini Banking</h1>
        <p>Bộ khung đã sẵn sàng để bạn xây dựng tài khoản, chuyển tiền và lịch sử giao dịch.</p>
        <div className="status">{status}</div>
        <h2>Bắt đầu từ đâu?</h2>
        <ol>
          <li>Tạo API đăng ký và đăng nhập trong backend.</li>
          <li>Tạo tài khoản và đọc số dư.</li>
          <li>Viết nghiệp vụ chuyển tiền cùng bút toán.</li>
          <li>Thay trang này bằng giao diện banking của bạn.</li>
        </ol>
      </div>
    </main>
  )
}

export default App

