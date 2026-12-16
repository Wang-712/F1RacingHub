import { Link, useParams } from 'react-router-dom'
import { ErrorState, LoadingState } from '../components/AsyncState'
import useApi from '../hooks/useApi'
import { getNews } from '../services/api'

/**
 * 资讯详情页：根据 URL 中的 id 展示完整内容
 */
export default function NewsDetail() {
  const { id } = useParams()
  const { data, loading, error, reload } = useApi(getNews, [])

  if (loading) {
    return <LoadingState label="正在加载资讯..." height={480} />
  }

  if (error) {
    return <ErrorState message={error} onRetry={reload} height={480} />
  }

  const item = (data || []).find((news) => String(news.id) === id)

  if (!item) {
    return (
      <div className="card flex flex-col items-center gap-4 p-16 text-center">
        <p className="font-display text-5xl font-bold text-racing-red">404</p>
        <p className="text-lg text-white">资讯不存在或已下线</p>
        <Link to="/" className="btn-primary">
          返回首页
        </Link>
      </div>
    )
  }

  const paragraphs = item.content?.length ? item.content : [item.summary]
  const dateText = new Date(`${item.date}T00:00:00`).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to="/#news"
        className="inline-flex items-center gap-2 text-sm text-racing-muted transition-colors hover:text-white"
      >
        <span aria-hidden="true">←</span> 返回资讯
      </Link>

      <article className="card mt-4 overflow-hidden">
        <header className="border-b border-white/10 bg-gradient-to-br from-racing-red/20 via-racing-card to-racing-card p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="badge bg-racing-red/15 text-red-400">
              {item.category}
            </span>
            <span className="text-xs text-racing-muted">{dateText}</span>
            <span className="text-xs text-racing-muted">
              阅读 {item.readTime}
            </span>
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
            {item.title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-racing-muted">
            {item.summary}
          </p>
        </header>

        <div className="space-y-5 p-6 text-[15px] leading-8 text-zinc-300 sm:p-8">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </article>

      <div className="mt-6 flex justify-center">
        <Link
          to="/#news"
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-5 py-2.5 text-sm font-medium text-racing-muted transition-colors hover:border-white/20 hover:text-white"
        >
          <span aria-hidden="true">←</span> 返回资讯
        </Link>
      </div>
    </div>
  )
}
