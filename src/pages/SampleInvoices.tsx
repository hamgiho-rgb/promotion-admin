import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import type { Vendor, SampleInvoice, SampleInvoiceItem } from '@/lib/types'
import { Button, Input, Select, InlineInput, Label, PageHeader, Drawer, Empty, Badge, Textarea } from '@/components/ui'

/* ───────────────────────────────────────────────
 * 샘플비 청구서 페이지
 * - 받는쪽: 회사명(브랜드명) 귀하 형식
 * - 라인: 품명 + 품목 + 수량 + 단가 (자유입력, 사이즈 없음)
 * - 공급가 + VAT 10% + 총합계
 * ─────────────────────────────────────────────── */

export default function SampleInvoicesPage() {
  const navigate = useNavigate()
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [list, setList] = useState<SampleInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<SampleInvoice | null>(null)
  const [vendorFilter, setVendorFilter] = useState<string>('all')

  async function load() {
    setLoading(true)
    const [{ data: vData }, { data: sData }] = await Promise.all([
      supabase.from('vendors').select('*').eq('vendor_type', 'customer').is('deleted_at', null).order('name'),
      supabase.from('sample_invoices').select('*').is('deleted_at', null).order('issue_date', { ascending: false }),
    ])
    setVendors(vData ?? [])
    setList(sData ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function vendorLabel(v: Vendor | undefined) {
    if (!v) return '—'
    return v.company_name ? `${v.name} (${v.company_name})` : v.name
  }
  function vendorName(id: string) {
    return vendorLabel(vendors.find(v => v.id === id))
  }

  async function handleDelete(s: SampleInvoice) {
    if (!confirm(`${s.issue_date} 샘플비 청구서를 삭제할까요?`)) return
    // soft delete
    const { error } = await supabase.from('sample_invoices').update({ deleted_at: new Date().toISOString() }).eq('id', s.id)
    if (error) return alert(error.message)
    load()
  }

  // 총액 계산 (라인 합계는 DB에 저장 안 하고, 리스트에선 생략)
  const filtered = list.filter(s => vendorFilter === 'all' || s.vendor_id === vendorFilter)

  // 월별 그룹핑
  const groupedByMonth = filtered.reduce<Record<string, SampleInvoice[]>>((acc, s) => {
    const month = s.issue_date.slice(0, 7)
    if (!acc[month]) acc[month] = []
    acc[month].push(s)
    return acc
  }, {})
  const months = Object.keys(groupedByMonth).sort((a, b) => b.localeCompare(a))

  return (
    <div>
      <PageHeader
        title="샘플비 청구서"
        description="샘플 제작비 영수증. 사이즈 없이 품명·품목·수량·단가만 입력합니다."
        action={
          <Button onClick={() => { setEditing(null); setDrawerOpen(true) }} disabled={vendors.length === 0}>＋ 새 샘플비 청구서</Button>
        }
      />

      {vendors.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <Empty icon="🏢" title="먼저 고객 거래처를 등록해주세요" />
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="p-3 border-b border-zinc-100 flex items-center gap-3 flex-wrap">
            <div className="w-56">
              <Select value={vendorFilter} onChange={e => setVendorFilter(e.target.value)}>
                <option value="all">모든 거래처</option>
                {vendors.map(v => <option key={v.id} value={v.id}>{vendorLabel(v)}</option>)}
              </Select>
            </div>
            <span className="text-[12px] text-zinc-500 ml-auto">{filtered.length}건</span>
          </div>

          {loading ? (
            <div className="p-16 text-center text-[12px] text-zinc-400">불러오는 중...</div>
          ) : filtered.length === 0 ? (
            <Empty icon="🧾" title="발행된 샘플비 청구서가 없습니다" description="＋ 버튼으로 새로 만드세요." />
          ) : (
            <div>
              {months.map(month => {
                const monthList = groupedByMonth[month]
                return (
                  <div key={month}>
                    <div className="px-4 py-2.5 bg-zinc-50 border-y border-zinc-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold text-zinc-900 tabular-nums">{month}</span>
                        <span className="text-[11px] text-zinc-500">· {monthList.length}건</span>
                      </div>
                    </div>
                    <table className="w-full text-[13px]">
                      <thead>
                        <tr className="text-left text-[11px] font-semibold uppercase text-zinc-500">
                          <th className="px-4 py-2.5 w-28">작성일</th>
                          <th className="px-4 py-2.5">거래처</th>
                          <th className="px-4 py-2.5">메모</th>
                          <th className="px-4 py-2.5 text-right">관리</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthList.map(s => (
                          <tr key={s.id} className="border-t border-zinc-100 hover:bg-zinc-50/50">
                            <td className="px-4 py-2.5 font-medium tabular-nums">
                              <button onClick={() => { setEditing(s); setDrawerOpen(true) }} className="hover:underline">
                                {s.issue_date.slice(5)}
                              </button>
                            </td>
                            <td className="px-4 py-2.5"><Badge color="violet">{vendorName(s.vendor_id)}</Badge></td>
                            <td className="px-4 py-2.5 text-zinc-500 truncate max-w-xs">{s.notes || '—'}</td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              <Button size="sm" variant="ghost" onClick={() => navigate(`/sample-invoices/${s.id}/print`)} title="영수증 양식 인쇄">🖨️ 출력</Button>
                              <Button size="sm" variant="ghost" onClick={() => { setEditing(s); setDrawerOpen(true) }}>수정</Button>
                              <Button size="sm" variant="ghost" onClick={() => handleDelete(s)} className="text-rose-600 hover:bg-rose-50">삭제</Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      <SampleInvoiceDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        editing={editing}
        vendors={vendors}
        onSaved={() => { setDrawerOpen(false); load() }}
      />
    </div>
  )
}

/* ─────────────────────────────────────────────
 * 샘플비 청구서 편집 Drawer
 * ───────────────────────────────────────────── */

interface LocalLine {
  tempId: string
  persistedId?: string
  line_date: string
  product_name: string
  item_name: string
  quantity: number
  unit_price: number
}
function newTempId() { return 'tmp_' + Math.random().toString(36).slice(2) }

function SampleInvoiceDrawer({ open, onClose, editing, vendors, onSaved }: {
  open: boolean
  onClose: () => void
  editing: SampleInvoice | null
  vendors: Vendor[]
  onSaved: () => void
}) {
  const navigate = useNavigate()
  const [form, setForm] = useState<Partial<SampleInvoice>>({})
  const [lines, setLines] = useState<LocalLine[]>([])
  const [originalIds, setOriginalIds] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editing) {
      setForm(editing)
      loadExisting(editing)
    } else {
      setForm({
        issue_date: new Date().toISOString().slice(0, 10),
        vendor_id: vendors[0]?.id,
        supplier_business_number: '216-21-18212',
        supplier_name: '써치(SEARCH)',
        supplier_ceo: '함기호',
        supplier_address: '서울시 동대문구 청계천로 1길 10, 2층',
        bank_info: '함기호(써치) 국민은행 038737-04-002188',
        vat_mode: 'exclusive',
      })
      setLines([])
      setOriginalIds(new Set())
    }
    setError(null)
    setDirty(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing])

  async function loadExisting(inv: SampleInvoice) {
    const { data } = await supabase
      .from('sample_invoice_items')
      .select('*')
      .eq('sample_invoice_id', inv.id)
      .order('sort_order')
    const loaded: LocalLine[] = (data ?? []).map((it: SampleInvoiceItem) => ({
      tempId: newTempId(),
      persistedId: it.id,
      line_date: it.line_date || '',
      product_name: it.product_name || '',
      item_name: it.item_name || '',
      quantity: Number(it.quantity),
      unit_price: Number(it.unit_price),
    }))
    setLines(loaded)
    setOriginalIds(new Set(loaded.map(l => l.persistedId!).filter(Boolean)))
  }

  function update(k: keyof SampleInvoice, v: any) {
    setForm(prev => ({ ...prev, [k]: v }))
    setDirty(true)
  }
  function updateLine(tempId: string, patch: Partial<LocalLine>) {
    setLines(prev => prev.map(l => l.tempId === tempId ? { ...l, ...patch } : l))
    setDirty(true)
  }
  function addLine() {
    const last = lines[lines.length - 1]
    setLines(prev => [
      ...prev,
      {
        tempId: newTempId(),
        line_date: last?.line_date || form.issue_date || '',
        product_name: last?.product_name || '',
        item_name: '',
        quantity: 1,
        unit_price: 0,
      },
    ])
    setDirty(true)
  }
  function removeLine(tempId: string) {
    setLines(prev => prev.filter(l => l.tempId !== tempId))
    setDirty(true)
  }

  const subtotal = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0), 0)
  const vatMode = (form.vat_mode as 'exclusive' | 'none') || 'exclusive'
  const vat = vatMode === 'none' ? 0 : Math.round(subtotal * 0.1)
  const total = subtotal + vat

  async function handleSave() {
    if (!form.vendor_id) return setError('받는 거래처를 선택해주세요.')
    if (!form.issue_date) return setError('작성일을 입력해주세요.')
    setSaving(true); setError(null)
    try {
      const payload: any = {
        vendor_id: form.vendor_id,
        issue_date: form.issue_date,
        supplier_business_number: form.supplier_business_number || null,
        supplier_name: form.supplier_name || null,
        supplier_ceo: form.supplier_ceo || null,
        supplier_address: form.supplier_address || null,
        bank_info: form.bank_info || null,
        notes: form.notes || null,
        vat_mode: form.vat_mode || 'exclusive',
      }

      let invoiceId: string
      if (editing) {
        const { error: upErr } = await supabase.from('sample_invoices').update(payload).eq('id', editing.id)
        if (upErr) throw upErr
        invoiceId = editing.id
      } else {
        const { data: ins, error: insErr } = await supabase.from('sample_invoices').insert(payload).select().single()
        if (insErr) throw insErr
        invoiceId = ins.id
      }

      // 라인 동기화
      const currentIds = new Set(lines.filter(l => l.persistedId).map(l => l.persistedId!))
      const toDelete = Array.from(originalIds).filter(id => !currentIds.has(id))
      if (toDelete.length > 0) {
        const { error: delErr } = await supabase.from('sample_invoice_items').delete().in('id', toDelete)
        if (delErr) throw delErr
      }

      const toInsert = lines.filter(l => !l.persistedId).map((l, i) => ({
        sample_invoice_id: invoiceId,
        line_date: l.line_date || null,
        product_name: l.product_name || null,
        item_name: l.item_name || null,
        quantity: Number(l.quantity) || 0,
        unit_price: Number(l.unit_price) || 0,
        sort_order: lines.indexOf(l),
      }))
      if (toInsert.length > 0) {
        const { error: insLnErr } = await supabase.from('sample_invoice_items').insert(toInsert)
        if (insLnErr) throw insLnErr
      }

      const toUpdate = lines.filter(l => l.persistedId)
      for (const l of toUpdate) {
        const idx = lines.indexOf(l)
        const { error: upLnErr } = await supabase.from('sample_invoice_items').update({
          line_date: l.line_date || null,
          product_name: l.product_name || null,
          item_name: l.item_name || null,
          quantity: Number(l.quantity) || 0,
          unit_price: Number(l.unit_price) || 0,
          sort_order: idx,
        }).eq('id', l.persistedId!)
        if (upLnErr) throw upLnErr
      }

      setSaving(false)
      setDirty(false)
      onSaved()
      // 저장 후 바로 인쇄로 이동 옵션은 제공만. 자동이동 X.
    } catch (e: any) {
      setSaving(false)
      setError(e?.message || '저장 실패')
    }
  }

  function handleClose() {
    if (dirty && !confirm('저장하지 않은 변경 사항이 있어요. 정말 닫을까요?')) return
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={handleClose}
      title={editing ? '샘플비 청구서 수정' : '새 샘플비 청구서'}
      width="xl"
      footer={<>
        {dirty && <span className="text-[11px] text-amber-600 mr-auto">● 변경 사항 있음</span>}
        {!dirty && editing && <span className="text-[11px] text-emerald-600 mr-auto">✓ 저장됨</span>}
        {editing && (
          <Button variant="secondary" onClick={() => navigate(`/sample-invoices/${editing.id}/print`)}>🖨️ 인쇄</Button>
        )}
        <Button variant="secondary" onClick={handleClose}>취소</Button>
        <Button onClick={handleSave} disabled={saving}>{saving ? '저장 중...' : '저장'}</Button>
      </>}
    >
      {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[12px]">{error}</div>}

      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label required>받는 거래처</Label>
            <Select value={form.vendor_id || ''} onChange={e => update('vendor_id', e.target.value)}>
              {vendors.map(v => (
                <option key={v.id} value={v.id}>
                  {v.company_name ? `${v.name} (${v.company_name})` : v.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>작성일</Label>
            <Input type="date" value={form.issue_date || ''} onChange={e => update('issue_date', e.target.value)} />
          </div>
          <div>
            <Label>부가세</Label>
            <Select value={form.vat_mode || 'exclusive'} onChange={e => update('vat_mode', e.target.value)}>
              <option value="exclusive">부가세 별도 10%</option>
              <option value="none">부가세 없음</option>
            </Select>
          </div>
        </div>

        {/* 라인 테이블 */}
        <div className="border border-zinc-200 rounded-lg overflow-hidden">
          <div className="px-3 py-2 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-zinc-700">청구 항목 {lines.length}건</span>
            <Button size="sm" onClick={addLine}>＋ 라인 추가</Button>
          </div>
          {lines.length === 0 ? (
            <div className="p-6 text-center text-[12px] text-zinc-400">
              아직 라인이 없어요. ＋ 라인 추가 버튼으로 시작하세요.
            </div>
          ) : (
            <table className="w-full text-[12px]">
              <thead>
                <tr className="text-left text-[10px] font-semibold uppercase text-zinc-500 bg-zinc-50/50">
                  <th className="px-2 py-2 w-24">날짜</th>
                  <th className="px-2 py-2">품명</th>
                  <th className="px-2 py-2">품목</th>
                  <th className="px-2 py-2 w-16 text-right">수량</th>
                  <th className="px-2 py-2 w-24 text-right">단가</th>
                  <th className="px-2 py-2 w-24 text-right">금액</th>
                  <th className="px-2 py-2 w-8"></th>
                </tr>
              </thead>
              <tbody>
                {lines.map(l => (
                  <tr key={l.tempId} className="border-t border-zinc-100">
                    <td className="px-2 py-1.5">
                      <InlineInput
                        value={l.line_date}
                        onCommit={v => updateLine(l.tempId, { line_date: v })}
                        className="text-[12px] px-2 py-1.5"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <InlineInput
                        value={l.product_name}
                        onCommit={v => updateLine(l.tempId, { product_name: v })}
                        className="text-[12px] px-2 py-1.5"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <InlineInput
                        value={l.item_name}
                        onCommit={v => updateLine(l.tempId, { item_name: v })}
                        className="text-[12px] px-2 py-1.5"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <InlineInput
                        type="number"
                        value={l.quantity}
                        onCommit={v => updateLine(l.tempId, { quantity: Number(v) || 0 })}
                        className="text-[12px] text-right tabular-nums px-2 py-1.5"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <InlineInput
                        type="number"
                        value={l.unit_price}
                        onCommit={v => updateLine(l.tempId, { unit_price: Number(v) || 0 })}
                        className="text-[12px] text-right tabular-nums px-2 py-1.5"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums font-medium">
                      ₩{((Number(l.quantity) || 0) * (Number(l.unit_price) || 0)).toLocaleString()}
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <button onClick={() => removeLine(l.tempId)} className="text-rose-500 hover:text-rose-700 text-lg w-7 h-7">×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 합계 */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3">
            <p className="text-[11px] text-zinc-500 uppercase font-semibold">공급가액</p>
            <p className="text-[16px] font-bold tabular-nums mt-1">₩{subtotal.toLocaleString()}</p>
          </div>
          <div className={`border rounded-lg p-3 ${vatMode === 'none' ? 'bg-zinc-100 border-zinc-200 opacity-60' : 'bg-zinc-50 border-zinc-200'}`}>
            <p className="text-[11px] text-zinc-500 uppercase font-semibold">
              부가세 {vatMode === 'none' ? '(없음)' : '(10%)'}
            </p>
            <p className="text-[16px] font-bold tabular-nums mt-1">₩{vat.toLocaleString()}</p>
          </div>
          <div className="bg-zinc-900 text-white rounded-lg p-3">
            <p className="text-[11px] text-white/70 uppercase font-semibold">총 합계</p>
            <p className="text-[16px] font-bold tabular-nums mt-1">₩{total.toLocaleString()}</p>
          </div>
        </div>

        {/* 메모 + 공급자 정보 (접기) */}
        <div>
          <Label>메모</Label>
          <Textarea rows={2} value={form.notes || ''} onChange={e => update('notes', e.target.value)} />
        </div>

        <details className="border border-zinc-200 rounded-lg">
          <summary className="px-3 py-2 cursor-pointer text-[12px] font-medium text-zinc-700 bg-zinc-50">
            공급자 정보 (기본값 — 필요할 때만 수정)
          </summary>
          <div className="p-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>사업자번호</Label><Input value={form.supplier_business_number || ''} onChange={e => update('supplier_business_number', e.target.value)} /></div>
              <div><Label>상호</Label><Input value={form.supplier_name || ''} onChange={e => update('supplier_name', e.target.value)} /></div>
              <div><Label>성명</Label><Input value={form.supplier_ceo || ''} onChange={e => update('supplier_ceo', e.target.value)} /></div>
              <div><Label>소재지</Label><Input value={form.supplier_address || ''} onChange={e => update('supplier_address', e.target.value)} /></div>
            </div>
            <div><Label>입금 계좌</Label><Input value={form.bank_info || ''} onChange={e => update('bank_info', e.target.value)} /></div>
          </div>
        </details>
      </div>
    </Drawer>
  )
}
