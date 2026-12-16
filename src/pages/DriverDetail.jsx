import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Chart from '../components/Chart'
import DriverPhoto from '../components/DriverPhoto'
import DriverLightbox from '../components/DriverLightbox'
import Flag from '../components/Flag'
import { LoadingState } from '../components/AsyncState'
import useApi from '../hooks/useApi'
import { getDriverDetail, refreshDriverDetail } from '../services/api'
import {
  baseTooltip,
  baseAxis,
  categoryAxis,
} from '../utils/chartTheme'

/**
 * 车手详情页（数据来自后端 API）
 * - 展示车手档案与职业统计
 * - ECharts 雷达图呈现六维能力
 * - 折线图展示本赛季积分走势
 */
export default function DriverDetail() {
  const { id } = useParams()
  // id 变化时重新请求（useApi 依赖项）
  const { data: driver, meta, loading, error, reload, refresh } = useApi(
    () => getDriverDetail(id),
    [id]
  )

  // 后端返回 careerPending 时，职业数据正在后台回填；静默刷新两次让页面自动更新
  useEffect(() => {
    if (!meta.careerPending || !id) return
    let alive = true
    const timers = [6000, 15000, 25000].map((delay) =>
      setTimeout(() => {
        if (alive) refresh(() => refreshDriverDetail(id))
      }, delay)
    )
    return () => {
      alive = false
      timers.forEach(clearTimeout)
    }
  }, [id, meta.careerPending, refresh])

  // 定妆照大图预览
  const [preview, setPreview] = useState(null)

  // 雷达图配置（依赖 driver）
  const radarOption = useMemo(() => {
    if (!driver?.radar) return null
    const indicators = [
      { name: '正赛节奏', key: 'pace' },
      { name: '排位赛', key: 'qualifying' },
      { name: '稳定性', key: 'consistency' },
      { name: '轮胎管理', key: 'tyreManagement' },
      { name: '雨战能力', key: 'wetSkill' },
      { name: '比赛策略', key: 'racecraft' },
    ]
    return {
      color: [driver.teamColor],
      tooltip: { ...baseTooltip },
      radar: {
        indicator: indicators.map((i) => ({ name: i.name, max: 100 })),
        radius: '66%',
        center: ['50%', '54%'],
        axisName: { color: '#c7c7d1', fontSize: 12 },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.12)' } },
        splitArea: {
          areaStyle: {
            color: ['rgba(255,255,255,0.02)', 'rgba(255,255,255,0.05)'],
          },
        },
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.12)' } },
      },
      series: [
        {
          type: 'radar',
          data: [
            {
              value: indicators.map((i) => driver.radar[i.key]),
              name: driver.name,
              areaStyle: { opacity: 0.25 },
              lineStyle: { width: 2.5 },
              symbolSize: 5,
            },
          ],
        },
      ],
    }
  }, [driver])

  // 积分走势图配置
  const progressionOption = useMemo(() => {
    if (!driver?.progression?.length) return null
    const isChampion = driver.id === 'antonelli'
    const championIdx = 18 // R19（index 0-based，第 19 场）
    return {
      color: [driver.teamColor],
      tooltip: { ...baseTooltip, trigger: 'axis' },
      grid: { top: 36, right: 20, bottom: 32, left: 44 },
      xAxis: {
        type: 'category',
        ...categoryAxis,
        boundaryGap: false,
        data: driver.progression.map((_, i) => `R${i + 1}`),
      },
      yAxis: { type: 'value', ...baseAxis },
      series: [
        {
          name: 'Points',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: isChampion ? 8 : 7,
          lineStyle: { width: isChampion ? 4 : 3 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: driver.teamColor + '55' },
                { offset: 1, color: driver.teamColor + '05' },
              ],
            },
          },
          data: driver.progression,
          // 🏆 Antonelli 专属：第 19 场冠军奖杯标记
          ...(isChampion && driver.progression.length > championIdx ? {
            markPoint: {
              symbol: 'pin',
              symbolSize: 64,
              label: {
                show: true,
                formatter: '👑',
                fontSize: 24,
                lineHeight: 28,
              },
              itemStyle: {
                color: '#fbbf24',
                borderColor: '#f59e0b',
                borderWidth: 3,
              },
              data: [
                {
                  xAxis: championIdx,
                  yAxis: driver.progression[championIdx],
                  name: 'World Champion',
                },
              ],
            },
            markLine: {
              silent: true,
              symbol: 'none',
              lineStyle: {
                color: '#fbbf24',
                type: 'dashed',
                width: 2,
              },
              label: {
                show: true,
                formatter: '👑 锁定冠军',
                position: 'end',
                color: '#fbbf24',
                fontSize: 12,
                fontWeight: 700,
              },
              data: [
                {
                  xAxis: championIdx,
                },
              ],
            },
          } : {}),
        },
      ],
    }
  }, [driver])

  // 加载中
  if (loading) {
    return <LoadingState label="正在加载车手档案..." height={520} />
  }

  // 404：车手不存在
  if (!driver) {
    const notFound = error?.toLowerCase().includes('not found')
    return (
      <div className="card p-12 text-center">
        <p className="text-lg text-white">
          {notFound ? `车手 "${id}" 不存在` : '车手不存在'}
        </p>
        {!notFound && error && (
          <p className="mx-auto mt-2 max-w-md text-sm text-racing-muted">{error}</p>
        )}
        <div className="mt-5 flex justify-center gap-3">
          {!notFound && error && (
            <button type="button" onClick={reload} className="btn-primary">
              重试
            </button>
          )}
          <Link to="/drivers" className="btn-primary">
            ← 返回车手列表
          </Link>
        </div>
      </div>
    )
  }

  const birthDate = new Date(`${driver.birthDate}T00:00:00`)

  // 职业统计四项
  const careerStats = [
    { label: '世界冠军', value: driver.championships, accent: true },
    { label: '分站胜利', value: driver.careerWins },
    { label: '领奖台', value: driver.podiums },
    { label: '杆位', value: driver.poles },
  ]

  return (
    <div className="space-y-6">
      {/* 返回按钮 */}
      <Link
        to="/drivers"
        className="inline-flex items-center gap-2 text-sm font-semibold text-racing-muted transition hover:text-white"
      >
        ← 返回车手列表
      </Link>

      {/* 车手头部信息卡 */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.06]">
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(120deg, ${driver.teamColor}30 0%, rgba(10,10,15,0.96) 60%)`,
          }}
        />
        <div className="relative flex flex-col gap-6 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
          {/* 定妆照 + 姓名等基本信息（照片位于显著位置，点击可看大图） */}
          <div className="flex items-end gap-4 sm:gap-7">
            <DriverPhoto
              driver={driver}
              variant="hero"
              eager
              onPreview={setPreview}
            />
            <div className="min-w-0 pb-1 sm:pb-2">
              <div className="flex flex-wrap items-center gap-3">
                <Flag code={driver.flag} width={44} />
                {driver.championships > 0 && (
                  <span className="badge bg-yellow-500/15 text-yellow-400">
                    ★ {driver.championships} 届世界冠军
                  </span>
                )}
              </div>
              <h1 className="mt-2 break-words font-display text-3xl font-bold uppercase leading-none text-white sm:text-5xl">
                {driver.name}
              </h1>
              <p className="mt-3 flex items-center gap-2 text-sm text-zinc-300">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: driver.teamColor }}
                />
                {driver.team}
              </p>
            </div>
          </div>

          {/* 本赛季积分大数字 */}
          <div className="shrink-0 self-start rounded-2xl border border-white/10 bg-black/30 px-8 py-5 text-center backdrop-blur-sm lg:self-auto">
            <p className="font-display text-5xl font-bold text-white">
              {driver.points}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.2em] text-racing-muted">
              {meta.season || '2026'} 赛季积分
            </p>
          </div>
        </div>
      </section>

      {/* 个人信息 + 简介 */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card p-6">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-racing-muted">
            个人资料
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-racing-muted">出生日期</dt>
              <dd className="text-right font-medium text-white">
                {driver.birthDate
                  ? birthDate.toLocaleDateString('zh-CN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-racing-muted">国籍</dt>
              <dd className="flex items-center gap-1.5 font-medium text-white">
                <Flag code={driver.flag} width={20} />
                {driver.country || '—'}
              </dd>
            </div>
            {driver.birthPlace && (
              <div className="flex justify-between gap-4">
                <dt className="text-racing-muted">出生地</dt>
                <dd className="text-right font-medium text-white">
                  {driver.birthPlace}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-racing-muted">车号</dt>
              <dd
                className="font-display text-lg font-bold"
                style={{ color: driver.teamColor }}
              >
                {driver.number || '—'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="card flex flex-col p-6 lg:col-span-2">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-racing-muted">
            简介
          </h2>
          <p className="text-base leading-relaxed text-zinc-300">{driver.bio}</p>
          <Link
            to="/teams"
            className="mt-auto pt-5 text-sm font-semibold transition hover:opacity-80"
            style={{ color: driver.teamColor }}
          >
            查看 {driver.team} 车队 →
          </Link>
        </div>
      </section>

      {/* 职业统计 */}
      <section>
        <h2 className="heading-display mb-4 text-2xl text-white">
          职业生涯数据
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {careerStats.map((stat) => (
            <div key={stat.label} className="card p-6 text-center">
              <p
                className={`font-display text-4xl font-bold ${
                  stat.accent && driver.championships > 0
                    ? 'text-racing-red'
                    : 'text-white'
                }`}
              >
                {stat.value}
              </p>
              <p className="mt-2 text-xs uppercase tracking-wider text-racing-muted">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Antonelli 专属：冠军时刻 + 积分走势 左右并排 */}
      {driver.id === 'antonelli' ? (
        <section className="relative overflow-hidden rounded-3xl border border-amber-400/30">
          <div className="absolute inset-0 bg-gradient-to-br from-amber-400/25 via-yellow-600/10 to-racing-dark" />
          {/* 光晕装饰 */}
          <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-amber-400/15 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-yellow-500/10 blur-3xl" />
          <div className="relative grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,400px)_1fr]">
            {/* 左：冠军纪念时刻 —— 竖屏视频 */}
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="text-base">🏆</span>
                <h2 className="heading-display text-xl text-white">
                  冠军纪念时刻
                </h2>
              </div>
              <p className="mb-3 text-sm text-racing-muted">
                Andrea Kimi Antonelli — 2026 世界冠军庆典
              </p>
              <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-black">
                <video
                  className="h-auto max-h-[640px] w-full max-w-[360px] object-contain"
                  controls
                  preload="metadata"
                >
                  <source src="/champion/celebration.mp4" type="video/mp4" />
                </video>
              </div>
            </div>
            {/* 右：积分走势图（相对左侧视频列垂直居中） */}
            <div className="flex flex-col justify-center">
              <h2 className="heading-display mb-2 text-xl text-white">
                {meta.season || '2026'} 赛季积分走势
              </h2>
              <p className="mb-2 text-sm text-racing-muted">
                逐轮累计积分
              </p>
              {progressionOption ? (
                <Chart option={progressionOption} height={400} />
              ) : (
                <LoadingState height={360} />
              )}
            </div>
          </div>
        </section>
      ) : (
        /* 其他车手：单独积分走势图 */
        <section className="card p-5 sm:p-6">
          <h2 className="heading-display text-xl text-white">
            {meta.season || '2026'} 赛季积分走势
          </h2>
          <p className="mb-2 text-sm text-racing-muted">
            逐轮累计积分
          </p>
          {progressionOption ? (
            <Chart option={progressionOption} height={360} />
          ) : (
            <LoadingState height={300} />
          )}
        </section>
      )}

      {/* 定妆照大图预览 */}
      <DriverLightbox photo={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
