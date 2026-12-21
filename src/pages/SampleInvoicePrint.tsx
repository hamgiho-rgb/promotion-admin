import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import type { SampleInvoice, SampleInvoiceItem, Vendor } from '@/lib/types'

/**
 * 샘플비 청구서 인쇄 (영수증 - 공급받는자용)
 * 사용자가 보여준 양식 그대로:
 * - "영 수 증 (공급받는자용)" 헤더
 * - 받는쪽: 회사명(브랜드명) 귀하
 * - 공급자 박스
 * - 작성일 / 금일 금액
 * - 날짜/품명/품목/수량/단가/금액 표 (사이즈 없음)
 * - 계좌 / 공급가 / 세액 / 총합계
 * - "위 금액을 청구(영수)함"
 */
export default function SampleInvoicePrint() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState<SampleInvoice | null>(null)
  const [items, setItems] = useState<SampleInvoiceItem[]>([])
  const [vendor, setVendor] = useState<Vendor | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [id])

  async function load() {
    if (!id) return
    setLoading(true)
    const { data: inv } = await supabase.from('sample_invoices').select('*').eq('id', id).single()
    if (!inv) { setLoading(false); return }
    setInvoice(inv)

    const { data: lns } = await supabase
      .from('sample_invoice_items')
      .select('*')
      .eq('sample_invoice_id', id)
      .order('sort_order')
    setItems(lns ?? [])

    const { data: v } = await supabase.from('vendors').select('*').eq('id', inv.vendor_id).single()
    setVendor(v ?? null)

    setLoading(false)
  }

  if (loading) return <div className="p-10 text-center text-zinc-400">불러오는 중...</div>
  if (!invoice) return <div className="p-10 text-center text-rose-600">샘플비 청구서를 찾을 수 없습니다.</div>

  const subtotal = items.reduce((s, i) => s + Number(i.amount || 0), 0)
  const vatMode = (invoice.vat_mode as 'exclusive' | 'none') || 'exclusive'
  const vat = vatMode === 'none' ? 0 : Math.round(subtotal * 0.1)
  const total = subtotal + vat

  // 받는쪽 표시: 회사명(브랜드명) — 회사명 있으면 그걸 앞에, 없으면 그냥 이름
  const vendorLabel = vendor
    ? (vendor.company_name ? `${vendor.company_name}(${vendor.name})` : vendor.name)
    : '—'

  // 같은 품명이 연달아 나올 때 한 번만 표시 (사용자 양식처럼)
  const linesWithNamePlaceholder = items.map((it, idx) => {
    const prev = items[idx - 1]
    const showName = !prev || (prev.product_name || '') !== (it.product_name || '') || (prev.line_date || '') !== (it.line_date || '')
    return { it, showName }
  })

  // 표의 빈 라인 패딩 (사용자 양식처럼 20줄 정도로 보임)
  const MIN_ROWS = 20
  const emptyRows = Math.max(0, MIN_ROWS - items.length)

  return (
    <div className="bg-zinc-100 min-h-screen py-8 print:bg-white print:py-0">
      {/* 상단 액션 바 (인쇄 시 숨김) */}
      <div className="max-w-[720px] mx-auto mb-4 px-3 sm:px-0 flex items-center justify-between flex-wrap gap-2 print:hidden">
        <button onClick={() => navigate('/sample-invoices')} className="text-[13px] text-zinc-600 hover:text-zinc-900 flex items-center gap-1">
          ← 목록으로
        </button>
        <button
          onClick={() => window.print()}
          className="px-4 py-2 bg-zinc-900 text-white rounded-lg text-[13px] font-medium hover:bg-zinc-800"
        >
          🖨️ 인쇄 / PDF 저장
        </button>
      </div>

      {/* 인쇄 영역 */}
      <div className="max-w-[720px] mx-auto bg-white shadow-sm print:shadow-none">
        <div className="p-6 sm:p-8 print:p-6" style={{ fontFamily: "'Pretendard','맑은 고딕',sans-serif" }}>
          {/* 제목 */}
          <div className="border-2 border-zinc-800 py-2 mb-0 relative">
            <h1 className="text-center text-xl font-bold tracking-[0.5em]">영 수 증</h1>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px]">(공급받는자용)</span>
          </div>

          {/* 받는쪽 */}
          <div className="border-x-2 border-b-2 border-zinc-800 py-2 text-center text-[13px]">
            <span className="font-semibold">{vendorLabel}</span> 귀하
          </div>

          {/* 공급자 박스 */}
          <table className="w-full border-collapse border-2 border-t-0 border-zinc-800 text-[12px]">
            <tbody>
              <tr>
                <td rowSpan={3} className="border border-zinc-800 w-16 text-center bg-white font-medium py-2 align-middle">공급자</td>
                <td className="border border-zinc-800 w-28 text-center bg-white py-1.5 font-medium">사업자번호</td>
                <td className="border border-zinc-800 py-1.5 text-center tabular-nums" colSpan={3}>{invoice.supplier_business_number || '—'}</td>
              </tr>
              <tr>
                <td className="border border-zinc-800 text-center bg-white py-1.5 font-medium">상호</td>
                <td className="border border-zinc-800 py-1.5 text-center">{invoice.supplier_name || '—'}</td>
                <td className="border border-zinc-800 w-16 text-center bg-white py-1.5 font-medium">성명</td>
                <td className="border border-zinc-800 py-1.5 text-center">{invoice.supplier_ceo || '—'}</td>
              </tr>
              <tr>
                <td className="border border-zinc-800 text-center bg-white py-1.5 font-medium">사업장<br/>소재지</td>
                <td className="border border-zinc-800 py-1.5 text-center text-[11px]" colSpan={3}>{invoice.supplier_address || '—'}</td>
              </tr>
            </tbody>
          </table>

          {/* 작성일 / 금일 금액 / 취급자 */}
          <table className="w-full border-collapse border-2 border-t-0 border-zinc-800 text-[12px]">
            <tbody>
              <tr>
                <td className="border border-zinc-800 w-28 text-center bg-white py-1.5 font-medium">작성일</td>
                <td className="border border-zinc-800 text-center py-1.5 font-medium">금일 금액</td>
                <td className="border border-zinc-800 w-20 text-center bg-white py-1.5 font-medium">취급자</td>
              </tr>
              <tr>
                <td className="border border-zinc-800 text-center py-1.5 tabular-nums">{invoice.issue_date}</td>
                <td className="border border-zinc-800 text-right py-1.5 pr-3 font-semibold tabular-nums">{total.toLocaleString()}</td>
                <td className="border border-zinc-800 text-center py-1.5"></td>
              </tr>
            </tbody>
          </table>

          {/* 라인 테이블 */}
          <table className="w-full border-collapse border-2 border-t-0 border-zinc-800 text-[12px]">
            <thead>
              <tr>
                <th className="border border-zinc-800 w-12 py-1.5 bg-white font-medium">날짜</th>
                <th className="border border-zinc-800 py-1.5 bg-white font-medium">품명</th>
                <th className="border border-zinc-800 py-1.5 bg-white font-medium">품목</th>
                <th className="border border-zinc-800 w-12 py-1.5 bg-white font-medium">수량</th>
                <th className="border border-zinc-800 w-20 py-1.5 bg-white font-medium">단가</th>
                <th className="border border-zinc-800 w-20 py-1.5 bg-white font-medium">금액</th>
              </tr>
            </thead>
            <tbody>
              {linesWithNamePlaceholder.map(({ it, showName }) => (
                <tr key={it.id}>
                  <td className="border border-zinc-800 text-center py-1 tabular-nums">
                    {showName ? (it.line_date ? it.line_date.slice(5).replace('-', '/') : '') : ''}
                  </td>
                  <td className="border border-zinc-800 px-2 py-1">
                    {showName ? (it.product_name || '') : ''}
                  </td>
                  <td className="border border-zinc-800 px-2 py-1 font-semibold">{it.item_name || ''}</td>
                  <td className="border border-zinc-800 text-center py-1 tabular-nums">{Number(it.quantity).toLocaleString()}</td>
                  <td className="border border-zinc-800 text-right py-1 pr-2 tabular-nums">{Number(it.unit_price).toLocaleString()}</td>
                  <td className="border border-zinc-800 text-right py-1 pr-2 tabular-nums">{Number(it.amount).toLocaleString()}</td>
                </tr>
              ))}
              {/* 빈 라인 패딩 */}
              {Array.from({ length: emptyRows }).map((_, i) => (
                <tr key={`empty-${i}`}>
                  <td className="border border-zinc-800 py-1"></td>
                  <td className="border border-zinc-800 py-1"></td>
                  <td className="border border-zinc-800 py-1"></td>
                  <td className="border border-zinc-800 text-center py-1 text-zinc-400">0</td>
                  <td className="border border-zinc-800 text-center py-1 text-zinc-400">−</td>
                  <td className="border border-zinc-800 text-center py-1 text-zinc-400">−</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* 하단: 계좌 + 합계 */}
          <table className="w-full border-collapse border-2 border-t-0 border-zinc-800 text-[12px]">
            <tbody>
              <tr>
                <td rowSpan={3} className="border border-zinc-800 w-56 text-center align-middle py-2 text-[11px] leading-relaxed">
                  {invoice.bank_info || '—'}
                </td>
                <td className="border border-zinc-800 text-center py-1.5 font-medium">금일 금액</td>
                <td className="border border-zinc-800 w-28 text-right py-1.5 pr-3 tabular-nums">{subtotal.toLocaleString()}</td>
              </tr>
              <tr>
                <td className="border border-zinc-800 text-center py-1.5 font-medium">
                  세액 {vatMode === 'none' ? '(면세)' : ''}
                </td>
                <td className="border border-zinc-800 text-right py-1.5 pr-3 tabular-nums">{vat.toLocaleString()}</td>
              </tr>
              <tr>
                <td className="border border-zinc-800 text-center py-1.5 font-medium">총 합계</td>
                <td className="border border-zinc-800 text-right py-1.5 pr-3 tabular-nums font-bold bg-yellow-200">{total.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>

          {/* 풋터 */}
          <div className="border-x-2 border-b-2 border-zinc-800 text-center py-2 text-[12px] font-medium">
            위 금액을 청구(영수)함
          </div>

          {invoice.notes && (
            <div className="mt-4 text-[11px] text-zinc-600 border-t border-zinc-200 pt-3">
              <p className="text-[10px] text-zinc-500 mb-1">메모</p>
              {invoice.notes}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media print {
          @page { size: A4; margin: 10mm; }
          body { background: white !important; }
        }
      `}</style>
    </div>
  )
}
