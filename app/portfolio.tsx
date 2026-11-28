"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import { type Content, initialProfile, safeUrl } from "../lib/model";
import { Disc, Draggable, Lightbox, Count, Blocks } from "./components";
import Lanyard from "./Lanyard";
import OrbitImages from "./OrbitImages";
import ImageTrail from "./ImageTrail";
import { stickerUrls, stickerLabels } from "../lib/sticker-assets";
import { awardImages } from "../lib/award-assets";
import CircularGallery, { type GalleryItem } from "./CircularGallery";
import { galleryIntroduction } from "../lib/gallery-introductions";
const nav = [
  ["home", "首页"],
  ["about", "关于我"],
  ["skills", "专业技能"],
  ["works", "精选作品"],
  ["social", "自媒体"],
  ["experience", "实践经历"],
  ["lab", "创意实验室"],
  ["contact", "联系我"],
];
export default function Portfolio({ content: c }: { content: Content }) {
  const p = c.profiles.find((x) => x.id === "main") || initialProfile;
  const [active, setActive] = useState("home");
  const [menu, setMenu] = useState(false);
  const [filter, setFilter] = useState("全部作品");
  const [platform, setPlatform] = useState("全部平台");
  const [kind, setKind] = useState("全部类型");
  const [date, setDate] = useState("");
  const [reset, setReset] = useState(0);
  const [light, setLight] = useState<{
    images: string[];
    index: number;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const cursor = useRef<HTMLDivElement>(null);
  const cats = useMemo(
    () => ["全部作品", ...c.categories.map((x) => x.title || "")],
    [c.categories],
  );
  const galleryCats = useMemo(
    () => cats.filter((category) => category !== "新媒体运营"),
    [cats],
  );
  const projects = useMemo(
    () =>
      c.projects
        .filter(
          (x) =>
            x.category !== "新媒体运营" &&
            (filter === "全部作品" || x.category === filter),
        )
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.sort - b.sort),
    [c.projects, filter],
  );
  const galleryItems = useMemo<GalleryItem[]>(
    () =>
      projects.map((work) => ({
        id: work.id,
        image: safeUrl(work.cover) || "/assets/poster-type.svg",
        text: work.title || "未命名作品",
        description: galleryIntroduction(work),
        category: work.category || "创意作品",
        href: "/works/" + work.id,
        fit: work.coverFit === "contain" ? "contain" : "cover",
        sample: work.sample,
      })),
    [projects],
  );
  useEffect(() => {
    const saved = sessionStorage.getItem("portfolio-filter");
    if (saved && galleryCats.includes(saved))
      requestAnimationFrame(() => setFilter(saved));
    const position = sessionStorage.getItem("portfolio-position");
    if (position) {
      requestAnimationFrame(() => window.scrollTo(0, Number(position)));
      sessionStorage.removeItem("portfolio-position");
    }
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("revealed");
            if (e.target.id) setActive(e.target.id);
          }
        }),
      { rootMargin: "-10% 0px -25% 0px", threshold: 0.05 },
    );
    document
      .querySelectorAll("main section, .reveal")
      .forEach((el) => io.observe(el));
    const move = (e: PointerEvent) => {
      if (!cursor.current) return;
      cursor.current.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
      cursor.current.textContent =
        (e.target as HTMLElement)
          .closest("[data-cursor]")
          ?.getAttribute("data-cursor") || "";
      cursor.current.classList.toggle(
        "cursor-label",
        !!cursor.current.textContent,
      );
    };
    window.addEventListener("pointermove", move);
    return () => {
      io.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, [galleryCats]);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [menu]);
  function select(v: string) {
    setFilter(v);
    sessionStorage.setItem("portfolio-filter", v);
  }
  const remember = () =>
    sessionStorage.setItem("portfolio-position", String(scrollY));
  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      setNotice("已复制到剪贴板");
    } catch {
      setNotice("复制失败，请手动选择联系方式");
    }
    setTimeout(() => setNotice(""), 3000);
  };
  const social = c.social_posts
    .filter(
      (x) =>
        (platform === "全部平台" || x.platform === platform) &&
        (kind === "全部类型" || x.kind === kind) &&
        (!date || String(x.date || "").startsWith(date)),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        String(b.date || "").localeCompare(String(a.date || "")),
    );
  return (
    <>
      <a className="skip-link" href="#about">
        跳到主要内容
      </a>
      <div ref={cursor} className="custom-cursor" />
      <header className="site-nav">
        <a className="wordmark" href="#home">
          LXT<span>®</span>
          <small>罗晓彤 / 创意档案</small>
        </a>
        <nav className={menu ? "nav-open" : ""} aria-label="主要导航">
          {nav.map(([id, label]) => (
            <a
              key={id}
              className={active === id ? "active" : ""}
              href={"#" + id}
              onClick={() => setMenu(false)}
            >
              {label}
            </a>
          ))}
        </nav>
        <button
          className="menu-toggle"
          aria-expanded={menu}
          aria-label={menu ? "关闭菜单" : "打开菜单"}
          onClick={() => setMenu(!menu)}
        >
          {menu ? "关闭 ×" : "目录 ☰"}
        </button>
        <span className="nav-edition">PERSONAL ARCHIVE</span>
      </header>
      <main>
        <section id="home" className="hero">
          <div className="hero-top">
            <span>独立思考 · 自由表达</span>
            <span>VOL. 01 — 灵感持续发生中</span>
          </div>
          <div className="hero-type">
            <p className="eyebrow">CREATIVE PORTFOLIO / 罗晓彤</p>
            <h1>
              <span>{p.name}</span>
              <em>
                {p.headline === "个人创意作品集" ? "个人创意" : p.headline}
              </em>
              <span className="last-line">
                {p.headline === "个人创意作品集" ? "作品集" : ""}
                <span className="title-star">✳</span>
              </span>
            </h1>
            <p className="hero-sub">{p.subtitle}</p>
            <div className="hero-actions">
              <a className="button lime" data-cursor="探索" href="#works">
                探索我的作品 <span>↗</span>
              </a>
              <a className="underlink" href="#about">
                了解更多关于我
              </a>
            </div>
          </div>
          <div className="cover-collage">
            <div className="orbit-label">IDEAS INTO REALITY</div>
            <Draggable className="hero-disc">
              <Disc />
            </Draggable>
            <Draggable className="cover-polaroid">
              <div className="tape" />
              <div className="polaroid-photo">
                <img
                  src={
                    safeUrl(p.heroPhoto) ||
                    "/assets/luo-xiaotong-color-photo.webp"
                  }
                  alt={p.name + "的彩色生活照片"}
                />
              </div>
              <div className="polaroid-caption">
                <span>一些灵感，一点不同。</span>
                <span>✶</span>
              </div>
            </Draggable>
            <span className="chrome-star">✧</span>
            <div className="green-note">
              保持好奇
              <br />
              保持创造<span>stay curious!</span>
            </div>
            <div className="film-label">
              ▥▥▥▥▥
              <br />
              LXT—CREATIVE—ARCHIVE
            </div>
            <div className="handwriting">
              Made of ideas
              <br /> & little moments
            </div>
            <div className="cassette">
              <span>SIDE A / 灵感随身听</span>
              <div>
                <i />
                <b>CREATIVE MIX</b>
                <i />
              </div>
              <small>90 MIN · LOOP FOREVER</small>
            </div>
          </div>
          <div className="hero-bottom">
            <span>会展策划与管理 / 创意实践者</span>
            <a href="#about">
              向下翻阅 <span className="scroll-line" />
            </a>
            <span>01 / THE BEGINNING</span>
          </div>
        </section>
        <section id="about" className="about paper">
          <div className="section-meta">
            <span>02 / ME, MYSELF & IDEAS</span>
            <span>关于我</span>
          </div>
          <div className="about-layout">
            <div className="about-image about-lanyard">
              <Lanyard
                frontImage={
                  safeUrl(p.photo) || "/assets/luo-xiaotong-portrait.jpg"
                }
                backImage="/assets/lanyard-back.svg"
                strapImage="/assets/lanyard-band.svg"
                name={p.name}
                role={p.major}
              />
            </div>
            <div className="about-copy">
              <p className="eyebrow">A LITTLE ABOUT ME</p>
              <h2>
                在日常里观察，
                <br />
                在创意中<span>生长。</span>
              </h2>
              <p className="intro">{p.intro}</p>
              <p>{p.position}</p>
              <div className="profile-facts">
                <div>
                  <small>专业背景</small>
                  <strong>{p.major}</strong>
                </div>
                <div>
                  <small>职业方向</small>
                  <strong>{p.career}</strong>
                </div>
                {p.education && (
                  <div>
                    <small>教育背景</small>
                    <strong>{p.education}</strong>
                  </div>
                )}
                {p.interests && (
                  <div>
                    <small>个人兴趣</small>
                    <strong>{p.interests}</strong>
                  </div>
                )}
                {p.strengths && (
                  <div>
                    <small>个人优势</small>
                    <strong>{p.strengths}</strong>
                  </div>
                )}
              </div>
              <blockquote>“{p.philosophy}”</blockquote>
              {p.resume && (
                <a
                  className="button dark"
                  href={safeUrl(p.resume)}
                  target="_blank"
                  rel="noreferrer"
                >
                  查看个人简历
                </a>
              )}
            </div>
          </div>
        </section>
        <section id="skills" className="skills">
          <div className="section-meta">
            <span>03 / MY CREATIVE TOOLKIT</span>
            <span>从想法，到落地。</span>
          </div>
          <div className="section-heading">
            <h2>
              把创意，<em>变成能力。</em>
            </h2>
            <p>
              不同的表达方式，
              <br />
              同样认真地对待每一个想法。
            </p>
          </div>
          <div className="skill-list">
            {c.skills.map((s, i) =>
              s.title === "新媒体运营" ? (
                <a
                  key={s.id}
                  className="skill-row skill-link"
                  href="#social"
                  aria-label="新媒体运营，前往我的自媒体"
                >
                  <span className="mono">0{i + 1}</span>
                  <span className="skill-symbol">◎</span>
                  <h3>{s.title}</h3>
                  <span className="skill-english">SOCIAL MEDIA</span>
                  <span className="skill-plus skill-link-label">查看</span>
                </a>
              ) : (
                <details key={s.id} className="skill-row">
                  <summary>
                    <span className="mono">0{i + 1}</span>
                    <span className="skill-symbol">
                      {["✳", "◎", "✥", "▧"][i % 4]}
                    </span>
                    <h3>{s.title}</h3>
                    <span className="skill-english">
                      {
                        [
                          "EVENT PLANNING",
                          "SOCIAL MEDIA",
                          "VISUAL DESIGN",
                          "VIDEO EDITING",
                        ][i % 4]
                      }
                    </span>
                    <span className="skill-plus">+</span>
                  </summary>
                  <div className="skill-description">
                    <p>{s.summary}</p>
                    <a
                      href="#works"
                      onClick={() =>
                        select(s.category || s.title || "全部作品")
                      }
                    >
                      浏览相关作品
                    </a>
                  </div>
                </details>
              ),
            )}
          </div>
        </section>
        <section className="index-section forest" id="directory">
          <div className="section-meta">
            <span>04 / PICK YOUR TRACK</span>
            <span>交互式作品目录</span>
          </div>
          <div className="disc-index">
            <div className="index-disc">
              <Disc />
              <span className="disc-center-text">
                灵感
                <br />
                不设限
              </span>
            </div>
            <div>
              <p className="eyebrow">EVERY IDEA HAS ITS OWN FREQUENCY</p>
              <h2>
                找到你的
                <br />
                <em>创意频率。</em>
              </h2>
              <div className="track-list">
                {cats.map((x, i) => (
                  <a
                    key={x}
                    href={x === "新媒体运营" ? "#social" : "#works"}
                    onClick={() => {
                      if (x !== "新媒体运营") select(x);
                    }}
                  >
                    <span>0{i + 1}</span>
                    {x}
                    <i>↗</i>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section id="works" className="works paper">
          <div className="section-meta">
            <span>05 / SELECTED WORKS</span>
            <span>想法的具体形状</span>
          </div>
          <div className="section-heading">
            <h2>
              精选<span>作品。</span>
            </h2>
            <p>
              关于策划、视觉、内容与影像。
              <br />
              每一份创作，都是一次新的探索。
            </p>
          </div>
          <div className="filters" aria-label="作品分类">
            {galleryCats.map((x) => (
              <button
                key={x}
                aria-pressed={filter === x}
                className={filter === x ? "selected" : ""}
                onClick={() => select(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <CircularGallery
            key={filter}
            items={galleryItems}
            bend={3}
            textColor="#ffffff"
            borderRadius={0.05}
            scrollEase={0.05}
            onItemClick={remember}
          />
        </section>
        <section id="social" className="social">
          <div className="section-meta">
            <span>06 / SOCIAL MEDIA ARCHIVE</span>
            <span>屏幕里的另一个我</span>
          </div>
          <div className="social-layout">
            <div>
              <p className="eyebrow">CREATE. SHARE. CONNECT.</p>
              <h2>
                我的
                <br />
                <em>自媒体。</em>
              </h2>
              <p className="muted">
                在小小的屏幕里，
                <br />
                装下大大的好奇心。
              </p>
              <div className="account-list">
                {c.social_accounts.length ? (
                  c.social_accounts.map((a) => (
                    <article key={a.id}>
                      <span>{a.platform}</span>
                      <h3>{a.title}</h3>
                      <p>{a.summary}</p>
                      <small>{a.direction}</small>
                      {safeUrl(a.url) && (
                        <a
                          className="underlink"
                          href={safeUrl(a.url)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          查看主页
                        </a>
                      )}
                    </article>
                  ))
                ) : (
                  <div className="editorial-empty">
                    下一条内容，正在酝酿。
                    <small>小红书账号：小罗要有钱</small>
                  </div>
                )}
              </div>
            </div>
            <div className="phone-collage">
              <div className="phone">
                <div className="phone-top">
                  <span>灵感收集器</span>
                  <span>▰</span>
                </div>
                <div className="phone-screen phone-screen-account">
                  <img
                    src="/assets/xiaohongshu-profile.jpg"
                    alt="小红书账号：小罗要有钱，个人主页截图"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="phone-button" />
              </div>
              <span className="phone-star">✷</span>
              <div className="social-note">
                分享欲，
                <br />
                也是创造力。
              </div>
            </div>
          </div>
          {c.social_accounts.some((a) =>
            ["followers", "likes", "views", "favorites"].some(
              (k) => a[k] !== undefined && a[k] !== "",
            ),
          ) && (
            <div className="social-metrics">
              {c.social_accounts.map((a) => (
                <div key={a.id}>
                  <span>
                    {a.title} · 手动更新 {a.metricsDate || "未填写日期"}
                  </span>
                  <div>
                    {[
                      ["followers", "粉丝"],
                      ["likes", "获赞"],
                      ["favorites", "收藏"],
                      ["views", "浏览"],
                      ["maxViews", "最高单篇浏览"],
                      ["maxLikes", "最高单篇点赞"],
                      ["hits", "热门内容"],
                      ["postCount", "发布作品"],
                    ].map(([k, l]) =>
                      a[k] !== undefined && a[k] !== "" ? (
                        <p key={k}>
                          <Count value={a[k]} />
                          <small>{l}</small>
                        </p>
                      ) : null,
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {c.social_posts.length > 0 && (
            <>
              <div className="social-filters">
                <select
                  aria-label="筛选平台"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                >
                  {[
                    "全部平台",
                    ...new Set(c.social_posts.map((x) => x.platform || "其他")),
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select
                  aria-label="筛选内容类型"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  {[
                    "全部类型",
                    ...new Set(c.social_posts.map((x) => x.kind || "图文笔记")),
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <input
                  aria-label="按发布月份筛选"
                  type="month"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="social-posts">
                {social.map((s) => (
                  <article key={s.id}>
                    {s.cover && (
                      <button
                        className="image-button"
                        onClick={() =>
                          setLight({ images: [s.cover!], index: 0 })
                        }
                      >
                        <img
                          src={safeUrl(s.cover)}
                          alt={s.title}
                          loading="lazy"
                        />
                      </button>
                    )}
                    <small>
                      {s.platform} / {s.date}
                    </small>
                    <h3>{s.title}</h3>
                    <p>{s.summary}</p>
                    {s.video && (
                      <video
                        src={safeUrl(s.video)}
                        controls
                        playsInline
                        preload="none"
                      />
                    )}
                    <div className="post-metrics">
                      {[
                        ["views", "浏览"],
                        ["likes", "赞"],
                        ["favorites", "收藏"],
                        ["comments", "评论"],
                      ].map(([k, l]) =>
                        s[k] !== undefined && s[k] !== "" ? (
                          <span key={k}>
                            {l} {s[k]}
                          </span>
                        ) : null,
                      )}
                    </div>
                    {s.blocks?.length ? (
                      <details>
                        <summary>内容详情与运营复盘</summary>
                        <Blocks blocks={s.blocks} />
                      </details>
                    ) : null}
                    {s.url && (
                      <a href={safeUrl(s.url)} target="_blank" rel="noreferrer">
                        查看原文
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
        <section id="experience" className="experience paper">
          <div className="section-meta">
            <span>07 / ALONG THE WAY</span>
            <span>实践经历</span>
          </div>
          <div className="experience-orbit">
            <OrbitImages
              images={awardImages}
              shape="ellipse"
              radiusX={340}
              radiusY={80}
              rotation={-8}
              duration={30}
              itemSize={90}
              depth={0.6}
              showPath
              centerContent={
                <h2>
                  每一步，<em>都算数。</em>
                </h2>
              }
            />
            <p className="experience-orbit-caption">
              把课堂里的思考，
              <br />
              带到真实的场景中。
            </p>
          </div>
          <div className="timeline">
            {c.experiences.length ? (
              c.experiences.map((e) => (
                <article className="ticket" key={e.id}>
                  <span>{e.date}</span>
                  <div>
                    <small>{e.kind}</small>
                    <h3>{e.title}</h3>
                    <p>{e.summary}</p>
                    {e.role && <p>负责：{e.role}</p>}
                    {e.result && <p>成果：{e.result}</p>}
                  </div>
                  <span className="ticket-code">▥▥▥</span>
                </article>
              ))
            ) : (
              <div className="experience-placeholder">
                <span>TO BE CONTINUED</span>
                <p>经历慢慢积累，故事继续发生。</p>
                <small>
                  把每一次尝试化作经验，让每一份认可成为继续向前的力量。
                </small>
              </div>
            )}
          </div>
          {p.resume && (
            <div className="resume-links">
              <a href={safeUrl(p.resume)} target="_blank" rel="noreferrer">
                在线预览简历
              </a>
              <a href={safeUrl(p.resume)} download>
                下载个人简历
              </a>
            </div>
          )}
        </section>
        <section id="lab" className="lab forest">
          <div className="section-meta">
            <span>08 / CREATIVE LAB</span>
            <button
              className="reset-button"
              onClick={() => setReset(reset + 1)}
            >
              重新开始
            </button>
          </div>
          <div className="section-heading">
            <h2>
              不务正业，<em>也很认真。</em>
            </h2>
            <p>
              创意实验室 / 一些没有标准答案的尝试。
              <br />
              移动鼠标或轻触画布，让灵感留下轨迹。
            </p>
          </div>
          <ImageTrail
            key={reset}
            items={stickerUrls}
            labels={stickerLabels}
            size={190}
            threshold={80}
            appearScale={0}
            zoom={2.4}
            flash={0.6}
            onItemClick={(index) => setLight({ images: stickerUrls, index })}
          />
        </section>
        <section id="contact" className="contact">
          <div className="section-meta">
            <span>09 / SAY HELLO</span>
            <span>下一次创意，从一句你好开始。</span>
          </div>
          <p className="eyebrow">LET&apos;S MAKE SOMETHING CREATIVE.</p>
          <h2>
            让我们一起
            <br />
            创造更多<span>可能。</span>
            <i>✳</i>
          </h2>
          <div className="contact-bottom">
            <div>
              {p.phone && (
                <div>
                  <span>电话</span>
                  <a href={"tel:" + p.phone}>{p.phone}</a>
                  <button onClick={() => copy(p.phone)}>复制</button>
                </div>
              )}
              {p.email && (
                <div>
                  <span>电子邮箱</span>
                  <a href={"mailto:" + p.email}>{p.email}</a>
                  <button onClick={() => copy(p.email)}>复制</button>
                </div>
              )}
              {p.wechat && (
                <div>
                  <span>微信</span>
                  <strong>{p.wechat}</strong>
                  <button onClick={() => copy(p.wechat)}>复制</button>
                </div>
              )}
              {p.qr && (
                <button
                  className="qr-button"
                  onClick={() => setLight({ images: [p.qr], index: 0 })}
                >
                  <img src={safeUrl(p.qr)} alt="联系二维码" />
                  查看二维码
                </button>
              )}
              {!p.phone && !p.email && !p.wechat && (
                <p className="contact-pending">
                  联系方式整理中，感谢你的关注。
                </p>
              )}
              {c.social_accounts
                .filter((a) => a.url)
                .map((a) => (
                  <a
                    className="underlink"
                    key={a.id}
                    href={safeUrl(a.url)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {a.platform} / {a.title}
                  </a>
                ))}
            </div>
            <div>
              {p.resume && (
                <a className="button dark" href={safeUrl(p.resume)} download>
                  下载个人简历
                </a>
              )}
              {p.email && (
                <a
                  className="button dark"
                  href={
                    "mailto:" +
                    p.email +
                    "?subject=" +
                    encodeURIComponent("作品集合作咨询")
                  }
                >
                  写一封邮件
                </a>
              )}
            </div>
          </div>
          <footer>
            <span>
              © {new Date().getFullYear()} {p.name} · 个人创意作品集
            </span>
            <span>保持热爱，保持创造。</span>
            <a href="#home">返回顶部 ↑</a>
          </footer>
        </section>
      </main>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
      {light && <Lightbox {...light} onClose={() => setLight(null)} />}
    </>
  );
}
