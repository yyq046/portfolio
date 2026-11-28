"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="error-page">
      <h1>页面暂时未能加载</h1>
      <p>请稍后重试。若问题持续，请检查数据库与服务配置。</p>
      <button className="button lime" onClick={reset}>
        重新加载
      </button>
    </main>
  );
}
