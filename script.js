// すべてブラウザ内だけで完結する見た目だけの演出。
// サーバー通信は一切行わないため、F5で更新すると必ず初期状態に戻る。

const timeline = document.getElementById("timeline");
const mainColumn = document.querySelector(".main");

/* ---------------- ブラウザタブのタイトル（未読件数を反映） ---------------- */
const NAV_TITLE_LABELS = {
  home: "ホーム",
  search: "話題を検索",
  notifications: "通知",
  profile: "山田 太郎",
  messages: "メッセージ",
  assistant: "Yアシスタント",
  bookmarks: "ブックマーク",
  communities: "コミュニティ",
  premium: "プレミアム",
  post: "ポスト",
  user: "プロフィール",
};
let unreadCount = 3;

function updateTabTitle(viewName) {
  const label = NAV_TITLE_LABELS[viewName] || "ホーム";
  document.title = unreadCount > 0 ? `(${unreadCount}) ${label} / Y` : `${label} / Y`;
}

/* ---------------- 画面切り替え（ホーム / 検索 / 通知） ---------------- */
let currentView = "home";
let previousView = "home";

function showView(name) {
  if (name !== currentView) {
    previousView = currentView;
    currentView = name;
  }
  const target = document.getElementById(`view-${name}`);
  document.querySelector(".layout").classList.toggle("is-wide", !!target && target.classList.contains("view-wide"));
  if (name === "bookmarks" && typeof renderBookmarks === "function") renderBookmarks();
  window.scrollTo(0, 0);
  document.querySelectorAll("section.view").forEach((v) => {
    v.style.display = v.id === `view-${name}` ? "" : "none";
  });
  document.querySelectorAll(".nav-item[data-view]").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === name);
  });
  if (name === "notifications" && unreadCount > 0) {
    unreadCount = 0;
    const badge = document.getElementById("notif-badge");
    if (badge) badge.style.display = "none";
  }
  updateTabTitle(name);
}

updateTabTitle("home");

document.querySelectorAll(".nav-item[data-view]").forEach((item) => {
  item.addEventListener("click", () => showView(item.dataset.view));
});

// 「←」ボタンとロゴはホームに戻る
document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.addEventListener("click", () => showView(btn.dataset.back));
});
document.querySelector(".logo").addEventListener("click", () => showView("home"));

document.getElementById("open-search-view").addEventListener("click", () => {
  showView("search");
  document.getElementById("search-input").focus();
});

/* ---------------- 投稿フォーム（モーダル） ---------------- */
const overlay = document.getElementById("compose-overlay");
const textarea = document.getElementById("compose-textarea");
const counter = document.getElementById("compose-counter");
const submitBtn = document.getElementById("compose-submit");
const ringProgress = document.getElementById("compose-ring-progress");
const RING_CIRCUMFERENCE = 62.8;
const MAX_CHARS = 280;

function openCompose() {
  overlay.classList.add("open");
  textarea.value = "";
  updateComposeCounter();
  submitBtn.disabled = true;
  setTimeout(() => textarea.focus(), 50);
}
function closeCompose() {
  overlay.classList.remove("open");
}

function updateComposeCounter() {
  const remaining = MAX_CHARS - textarea.value.length;
  const progress = Math.min(textarea.value.length / MAX_CHARS, 1);
  ringProgress.setAttribute("stroke-dashoffset", RING_CIRCUMFERENCE * (1 - progress));
  if (remaining <= 20) {
    counter.textContent = remaining;
    ringProgress.style.stroke = remaining < 0 ? "#f4212e" : "#ffd400";
  } else {
    counter.textContent = "";
    ringProgress.style.stroke = "#1d9bf0";
  }
}

document.getElementById("open-compose").addEventListener("click", openCompose);
document.getElementById("quick-compose").addEventListener("click", openCompose);
document.getElementById("compose-close").addEventListener("click", closeCompose);
overlay.addEventListener("click", (e) => {
  if (e.target === overlay) closeCompose();
});

textarea.addEventListener("input", () => {
  updateComposeCounter();
  submitBtn.disabled = textarea.value.trim().length === 0 || textarea.value.length > MAX_CHARS;
});

submitBtn.addEventListener("click", () => {
  const text = textarea.value.trim();
  if (!text) return;
  timeline.insertAdjacentElement("afterbegin", buildPost("山田 太郎", "@yamada_taro", "images/avatar-default.svg", text));
  closeCompose();
});

/* ---------------- 新規投稿・返信の共通テンプレート ---------------- */
function buildPost(name, handle, avatarSrc, text) {
  const article = document.createElement("article");
  article.className = "post";
  article.innerHTML = `
    <img class="avatar" src="${avatarSrc}" alt="${name}のアイコン">
    <div class="post-body">
      <div class="post-meta">
        <span class="name">${name}</span>
        <span class="handle">${handle}</span>
        <span class="time">· たった今</span>
        <button class="post-more" type="button" title="もっと見る"><svg><use href="#i-more"></use></svg></button>
      </div>
      <div class="post-text"></div>
      <div class="post-actions">
        <div class="post-action reply"><svg><use href="#i-comment"></use></svg><span class="count">0</span></div>
        <div class="post-action repost"><svg><use href="#i-repost"></use></svg><span class="count">0</span></div>
        <div class="post-action like"><svg><use href="#i-heart"></use></svg><span class="count">0</span></div>
        <div class="post-action view"><svg><use href="#i-chart"></use></svg><span class="count">1</span></div>
        <div class="post-actions-end"><div class="post-action bookmark"><svg><use href="#i-bookmark"></use></svg></div><div class="post-action share"><svg><use href="#i-share"></use></svg></div></div>
      </div>
      <div class="reply-box">
        <textarea class="reply-textarea" placeholder="返信をポスト"></textarea>
        <button class="reply-submit-btn">返信する</button>
      </div>
    </div>
  `;
  // テキストはノードとして挿入（HTMLとして解釈させない）
  article.querySelector(".post-text").textContent = text;
  return article;
}

/* ---------------- 投稿の操作（いいね・リポスト・返信）はホーム/プロフィール共通でイベント委任 ---------------- */
mainColumn.addEventListener("click", (e) => {
  const likeBtn = e.target.closest(".post-action.like");
  if (likeBtn) {
    const countEl = likeBtn.querySelector(".count");
    const icon = likeBtn.querySelector("svg");
    const count = parseInt(countEl.textContent.replace(/,/g, ""), 10);
    const liked = likeBtn.classList.toggle("liked");
    countEl.textContent = (liked ? count + 1 : count - 1).toLocaleString("ja-JP");
    if (liked) {
      icon.classList.add("icon-pulse");
      icon.addEventListener("animationend", () => icon.classList.remove("icon-pulse"), { once: true });
    }
    return;
  }

  const repostBtn = e.target.closest(".post-action.repost");
  if (repostBtn) {
    const countEl = repostBtn.querySelector(".count");
    const count = parseInt(countEl.textContent.replace(/,/g, ""), 10);
    const reposted = repostBtn.classList.toggle("reposted");
    countEl.textContent = (reposted ? count + 1 : count - 1).toLocaleString("ja-JP");
    return;
  }

  const bookmarkBtn = e.target.closest(".post-action.bookmark");
  if (bookmarkBtn) {
    bookmarkBtn.classList.toggle("bookmarked");
    return;
  }

  const replyBtn = e.target.closest(".post-action.reply");
  if (replyBtn) {
    const box = replyBtn.closest(".post-body").querySelector(".reply-box");
    const isOpen = box.style.display === "flex";
    box.style.display = isOpen ? "none" : "flex";
    if (!isOpen) box.querySelector(".reply-textarea").focus();
    return;
  }

  const replySubmit = e.target.closest(".reply-submit-btn");
  if (replySubmit) {
    const box = replySubmit.closest(".reply-box");
    const box_textarea = box.querySelector(".reply-textarea");
    const text = box_textarea.value.trim();
    if (!text) return;
    const currentPost = replySubmit.closest(".post");
    const replyPost = buildPost("山田 太郎", "@yamada_taro", "images/avatar-default.svg", text);
    currentPost.insertAdjacentElement("afterend", replyPost);
    box_textarea.value = "";
    box.style.display = "none";
    return;
  }
});

/* ---------------- ホームタブ切り替え（見た目のみ） ---------------- */
document.querySelectorAll(".home-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".home-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
  });
});

/* ---------------- プロフィールタブ切り替え（見た目のみ・自分／他の人の両方） ---------------- */
document.querySelectorAll(".tabs .tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    tab.parentElement.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
  });
});

/* ---------------- プロフィール編集フォーム（モーダル） ---------------- */
const editOverlay = document.getElementById("edit-profile-overlay");
const nameInput = document.getElementById("edit-name-input");
const bioInput = document.getElementById("edit-bio-input");
const avatarInput = document.getElementById("edit-avatar-input");
const myNameText = document.getElementById("my-name-text");
const myBio = document.getElementById("my-bio");
const myAvatar = document.getElementById("my-avatar");
const nameTextTargets = [
  document.getElementById("my-name-text"),
  document.getElementById("top-name-text"),
  document.getElementById("chip-name-text"),
];
const avatarTargets = [
  document.getElementById("my-avatar"),
  document.getElementById("chip-avatar"),
  document.getElementById("quick-compose-avatar"),
  document.getElementById("compose-avatar"),
];

function openEditProfile() {
  nameInput.value = myNameText.textContent.trim();
  bioInput.value = myBio.textContent.trim();
  avatarInput.value = myAvatar.getAttribute("src").replace("images/", "");
  editOverlay.classList.add("open");
}
function closeEditProfile() {
  editOverlay.classList.remove("open");
}

document.getElementById("open-edit-profile").addEventListener("click", openEditProfile);
document.getElementById("edit-profile-close").addEventListener("click", closeEditProfile);
editOverlay.addEventListener("click", (e) => {
  if (e.target === editOverlay) closeEditProfile();
});

document.getElementById("edit-profile-save").addEventListener("click", () => {
  if (nameInput.value.trim()) {
    nameTextTargets.forEach((el) => { if (el) el.textContent = nameInput.value.trim(); });
  }
  if (bioInput.value.trim()) myBio.textContent = bioInput.value.trim();
  if (avatarInput.value.trim()) {
    avatarTargets.forEach((el) => { if (el) el.setAttribute("src", "images/" + avatarInput.value.trim()); });
  }
  closeEditProfile();
});

/* ---------------- 通知・話題を検索のタブ切り替え（見た目のみ） ---------------- */
[".notif-tab", ".explore-tab"].forEach((selector) => {
  document.querySelectorAll(selector).forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(selector).forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
    });
  });
});



/* =====================================================================
   追加画面の動き（すべてブラウザ内だけ。F5で元に戻る）
   ===================================================================== */

const ME = { name: "山田 太郎", handle: "@yamada_taro" };
function myAvatarSrc() {
  return document.getElementById("my-avatar").getAttribute("src");
}
function myName() {
  return document.getElementById("my-name-text").textContent.trim() || ME.name;
}
function nowLabel() {
  const d = new Date();
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h < 12 ? "午前" : "午後"}${h % 12 === 0 ? 12 : h % 12}:${m}`;
}
function parseCount(el) {
  return parseInt((el.textContent || "0").replace(/[^0-9]/g, ""), 10) || 0;
}

/* ---------------- 他の人のプロフィール ---------------- */
const USERS = {
  hanako: {
    name: "鈴木 花子", handle: "@hanako_suzu", avatar: "images/avatar-user2.svg",
    bio: "高校2年 / 写真部 / 週末はカフェめぐり。オープンキャンパスで体験授業受けてきます",
    location: "どこかの高校", joined: "2025年1月からYを利用しています",
    following: 256, followers: 1024, posts: 86, followsYou: true,
    cover: "linear-gradient(135deg, #f91880, #7856ff)",
  },
  jiro: {
    name: "佐藤 次郎", handle: "@jiro_sato", avatar: "images/avatar-user3.svg",
    bio: "ゲームとガジェットが好き。最近DevToolsにハマってます",
    location: "どこかの高校", joined: "2024年9月からYを利用しています",
    following: 98, followers: 487, posts: 152, followsYou: false,
    cover: "linear-gradient(135deg, #00ba7c, #1d9bf0)",
  },
};
const following = {};
let currentUser = null;

function syncFollowButtons(key) {
  document.querySelectorAll(".follow-btn").forEach((btn) => {
    const owner = btn.id === "user-follow-btn" ? currentUser : btn.closest("[data-user]")?.dataset.user;
    if (owner !== key) return;
    btn.classList.toggle("following", !!following[key]);
    btn.textContent = following[key] ? "フォロー中" : "フォロー";
  });
}

function openUser(key) {
  if (key === "me") {
    showView("profile");
    return;
  }
  const u = USERS[key];
  if (!u) return;
  currentUser = key;
  document.getElementById("user-top-name").textContent = u.name;
  document.getElementById("user-post-count").textContent = u.posts.toLocaleString("ja-JP");
  document.getElementById("user-cover").style.background = u.cover;
  document.getElementById("user-avatar").setAttribute("src", u.avatar);
  document.getElementById("user-name-text").textContent = u.name;
  document.getElementById("user-handle").textContent = u.handle;
  document.getElementById("user-follows-you").style.display = u.followsYou ? "" : "none";
  document.getElementById("user-bio").textContent = u.bio;
  document.getElementById("user-location").textContent = u.location;
  document.getElementById("user-joined").textContent = u.joined;
  document.getElementById("user-following-count").textContent = u.following.toLocaleString("ja-JP");
  document.getElementById("user-followers-count").textContent = (u.followers + (following[key] ? 1 : 0)).toLocaleString("ja-JP");
  syncFollowButtons(key);
  const sources = [...timeline.querySelectorAll(".post")].filter(
    (a) => a.querySelector(".post-meta .handle")?.textContent.trim() === u.handle
  );
  renderMirror(document.getElementById("user-posts"), sources, "まだポストはありません");
  NAV_TITLE_LABELS.user = u.name;
  showView("user");
}

document.addEventListener("click", (e) => {
  const followBtn = e.target.closest(".follow-btn");
  if (followBtn) {
    e.stopPropagation();
    const key = followBtn.id === "user-follow-btn" ? currentUser : followBtn.closest("[data-user]")?.dataset.user;
    if (!key) {
      const on = followBtn.classList.toggle("following");
      followBtn.textContent = on ? "フォロー中" : "フォロー";
      return;
    }
    following[key] = !following[key];
    syncFollowButtons(key);
    if (currentView === "user" && currentUser === key) {
      const el = document.getElementById("user-followers-count");
      el.textContent = (parseCount(el) + (following[key] ? 1 : -1)).toLocaleString("ja-JP");
    }
    return;
  }
  const link = e.target.closest(".user-link, .open-user");
  if (link && !e.target.closest("button")) {
    e.stopPropagation();
    openUser(link.dataset.user);
  }
});

document.getElementById("user-back").addEventListener("click", () => showView(previousView === "user" ? "home" : previousView));
document.getElementById("user-dm-btn").addEventListener("click", () => {
  showView("messages");
  openThread(currentUser);
});

/* ---------------- 投稿のコピー表示（ブックマーク／他の人のプロフィールで使う） ---------------- */
// コピーした投稿のボタンは、元の投稿のボタンを押したのと同じ扱いにする
function renderMirror(container, sources, emptyText) {
  container.innerHTML = "";
  sources.forEach((src) => {
    const clone = src.cloneNode(true);
    clone.dataset.mirrorOf = src.dataset.postId;
    clone.removeAttribute("data-post-id");
    clone.querySelector(".reply-box")?.remove();
    container.appendChild(clone);
  });
  if (!sources.length && emptyText) {
    const empty = document.createElement("div");
    empty.className = "empty-body";
    empty.textContent = emptyText;
    container.appendChild(empty);
  }
}

document.querySelectorAll("#bookmark-list, #user-posts").forEach((container) => {
  container.addEventListener(
    "click",
    (e) => {
      const clone = e.target.closest("[data-mirror-of]");
      if (!clone) return;
      const src = document.querySelector(`.post[data-post-id="${clone.dataset.mirrorOf}"]`);
      if (!src) return;
      if (e.target.closest(".user-link")) return;
      e.stopPropagation();
      const action = e.target.closest(".post-action");
      if (!action || action.classList.contains("reply")) {
        openPostDetail(src);
        return;
      }
      const kind = ["like", "repost", "bookmark"].find((k) => action.classList.contains(k));
      if (!kind) return;
      src.querySelector(`.post-action.${kind}`).click();
      if (container.id === "bookmark-list") renderBookmarks();
      else openUser(currentUser);
    },
    true
  );
});

/* ---------------- ブックマーク ---------------- */
function renderBookmarks() {
  const sources = [...document.querySelectorAll(".post[data-post-id]")].filter((a) =>
    a.querySelector(".post-action.bookmark.bookmarked")
  );
  renderMirror(document.getElementById("bookmark-list"), sources);
  document.getElementById("bookmark-empty").style.display = sources.length ? "none" : "";
}

/* ---------------- ポスト詳細 ---------------- */
let detailSource = null;
let replySeq = 0;
const REPLIES = {
  p1: [
    ["鈴木 花子", "@hanako_suzu", "images/avatar-user2.svg", "1,200円あったら何買う？"],
    ["佐藤 次郎", "@jiro_sato", "images/avatar-user3.svg", "節約えらい。おれは昨日ゲームに全部使った"],
    ["ゴリラ", "@gorilla_uho", "images/avatar-gorilla.svg", "ウホ（バナナなら奢る）"],
  ],
  p3: [["佐藤 次郎", "@jiro_sato", "images/avatar-user3.svg", "おれも行く！"]],
};
REPLIES.m1 = REPLIES.p1;

function buildReply(name, handle, avatar, text, toHandle) {
  const post = buildPost(name, handle, avatar, text);
  post.dataset.postId = `r${++replySeq}`;
  const to = document.createElement("div");
  to.className = "reply-to";
  to.innerHTML = "返信先: <span></span>さん";
  to.querySelector("span").textContent = toHandle;
  post.querySelector(".post-meta").after(to);
  return post;
}

function fillDetail() {
  const src = detailSource;
  const q = (sel) => src.querySelector(sel);
  document.getElementById("detail-avatar").setAttribute("src", q("img.avatar").getAttribute("src"));
  document.getElementById("detail-name").textContent = q(".post-meta .name").textContent;
  document.getElementById("detail-handle").textContent = q(".post-meta .handle").textContent;
  document.getElementById("detail-text").innerHTML = q(".post-text").innerHTML;
  const img = q(".post-image");
  document.getElementById("detail-image").innerHTML = img ? img.outerHTML : "";
  const time = q(".post-meta .time");
  document.getElementById("detail-time").textContent = time.getAttribute("title") || time.textContent.replace("·", "").trim();
  document.getElementById("detail-views").textContent = q(".post-action.view .count").textContent;
  document.getElementById("detail-reposts").textContent = q(".post-action.repost .count").textContent;
  document.getElementById("detail-replies").textContent = q(".post-action.reply .count").textContent;
  document.getElementById("detail-likes").textContent = q(".post-action.like .count").textContent;
  document.querySelectorAll("#post-detail [data-proxy]").forEach((btn) => {
    const kind = btn.dataset.proxy;
    const srcBtn = q(`.post-action.${kind}`);
    ["liked", "reposted", "bookmarked"].forEach((c) => btn.classList.toggle(c, !!srcBtn?.classList.contains(c)));
  });
  document.getElementById("detail-reply-avatar").setAttribute("src", myAvatarSrc());
}

function openPostDetail(article) {
  detailSource = article;
  const id = article.dataset.postId;
  fillDetail();
  const list = document.getElementById("detail-replies-list");
  list.innerHTML = "";
  const handle = article.querySelector(".post-meta .handle").textContent.trim();
  (REPLIES[id] || []).forEach(([n, h, a, t]) => list.appendChild(buildReply(n, h, a, t, handle)));
  if (!list.children.length) {
    list.innerHTML = '<div class="no-replies">まだ返信はありません</div>';
  }
  document.getElementById("detail-reply-input").value = "";
  document.getElementById("detail-reply-btn").disabled = true;
  showView("post");
}

mainColumn.addEventListener("click", (e) => {
  if (e.target.closest(".post-action, .reply-box, .post-more, .user-link, button, textarea, input, a, #bookmark-list, #user-posts")) return;
  const article = e.target.closest(".post[data-post-id]");
  if (article) openPostDetail(article);
});

document.getElementById("post-detail-back").addEventListener("click", () => showView(previousView === "post" ? "home" : previousView));

document.querySelectorAll("#post-detail [data-proxy]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (btn.dataset.proxy === "reply") {
      document.getElementById("detail-reply-input").focus();
      return;
    }
    detailSource.querySelector(`.post-action.${btn.dataset.proxy}`).click();
    fillDetail();
  });
});

const detailReplyInput = document.getElementById("detail-reply-input");
detailReplyInput.addEventListener("input", () => {
  document.getElementById("detail-reply-btn").disabled = detailReplyInput.value.trim().length === 0;
});
document.getElementById("detail-reply-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = detailReplyInput.value.trim();
  if (!text) return;
  const id = detailSource.dataset.postId;
  const handle = detailSource.querySelector(".post-meta .handle").textContent.trim();
  REPLIES[id] = [...(REPLIES[id] || []), [myName(), ME.handle, myAvatarSrc(), text]];
  const list = document.getElementById("detail-replies-list");
  list.querySelector(".no-replies")?.remove();
  list.appendChild(buildReply(myName(), ME.handle, myAvatarSrc(), text, handle));
  const countEl = detailSource.querySelector(".post-action.reply .count");
  countEl.textContent = (parseCount(countEl) + 1).toLocaleString("ja-JP");
  detailReplyInput.value = "";
  document.getElementById("detail-reply-btn").disabled = true;
  fillDetail();
});

/* ---------------- メッセージ ---------------- */
let currentThread = "hanako";
function openThread(key) {
  if (!document.querySelector(`.dm-conversation[data-thread="${key}"]`)) return;
  currentThread = key;
  document.querySelectorAll(".dm-thread-item").forEach((t) => t.classList.toggle("active", t.dataset.thread === key));
  document.querySelectorAll(".dm-conversation").forEach((c) => {
    c.style.display = c.dataset.thread === key ? "" : "none";
  });
  const box = document.querySelector(`.dm-conversation[data-thread="${key}"] .dm-messages`);
  box.scrollTop = box.scrollHeight;
}
document.querySelectorAll(".dm-thread-item").forEach((item) => {
  item.addEventListener("click", () => openThread(item.dataset.thread));
});
document.getElementById("dm-composer").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("dm-input");
  const text = input.value.trim();
  if (!text) return;
  const msg = document.createElement("div");
  msg.className = "dm-msg me";
  msg.innerHTML = '<div class="dm-bubble"></div><div class="dm-time"></div>';
  msg.querySelector(".dm-bubble").textContent = text;
  msg.querySelector(".dm-time").textContent = nowLabel();
  const box = document.querySelector(`.dm-conversation[data-thread="${currentThread}"] .dm-messages`);
  box.appendChild(msg);
  box.scrollTop = box.scrollHeight;
  document.querySelector(`.dm-thread-item[data-thread="${currentThread}"] .dm-preview`).textContent = `あなた: ${text}`;
  input.value = "";
});

/* ---------------- Yアシスタント（キーワードで決まった答えを返す） ---------------- */
const ASSISTANT_ANSWERS = [
  [/フォロワー|フォロー/, "本物のフォロワーは、続けて投稿して、ほかの人と交流すると少しずつ増えます。ちなみにこの画面のフォロワー数なら、右クリックして「検証」を開けば一瞬で100万人にできます。もちろん、あなたのブラウザの中だけの話です。"],
  [/DevTools|検証|デブツール|開発者/i, "DevTools（デベロッパーツール）は、ブラウザに最初から入っている「ページの中身を見る道具」です。画面の上で右クリックして「検証」を押すか、F12キーで開けます。書き換えた内容は、ページを再読み込みすると元に戻ります。"],
  [/トレンド|話題/, "いまのトレンドは #なんちゃってハッキング、#オープンキャンパス、#プロコン部 です。……と言いつつ、このトレンドも画面に書いてあるだけなので、検証から好きな言葉に変えられます。"],
  [/スクショ|スクリーンショット|本物|信用|偽/, "スクショは簡単に作り変えられます。画面の文字や数字はブラウザの中で書き換えられるので、スクショだけを証拠にするのは危険です。気になったら、そのサービスを自分で開いて確かめましょう。"],
];
const ASSISTANT_DEFAULT = "ごめんなさい、授業用デモなので決まった質問にしか答えられません。下の候補から選んでみてください。";

function addAssistantRow(className, text) {
  const log = document.getElementById("assistant-log");
  const row = document.createElement("div");
  row.className = className;
  if (className.startsWith("assistant-a")) {
    row.innerHTML = '<svg><use href="#i-sparkle"></use></svg><div class="assistant-a-text"></div>';
    row.querySelector(".assistant-a-text").textContent = text;
  } else {
    row.textContent = text;
  }
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
  return row;
}
function askAssistant(question) {
  const q = question.trim();
  if (!q) return;
  addAssistantRow("assistant-q", q);
  const typing = addAssistantRow("assistant-a typing", "考えています…");
  const hit = ASSISTANT_ANSWERS.find(([re]) => re.test(q));
  setTimeout(() => {
    typing.classList.remove("typing");
    typing.querySelector(".assistant-a-text").textContent = hit ? hit[1] : ASSISTANT_DEFAULT;
    const log = document.getElementById("assistant-log");
    log.scrollTop = log.scrollHeight;
  }, 700);
}
document.querySelectorAll(".assistant-chip").forEach((chip) => {
  chip.addEventListener("click", () => askAssistant(chip.textContent));
});
document.getElementById("assistant-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("assistant-input");
  askAssistant(input.value);
  input.value = "";
});

/* ---------------- 画面下の短い通知 ---------------- */
let toastTimer = null;
function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

/* ---------------- コミュニティ（参加でメンバー数+1） ---------------- */
document.querySelectorAll(".community-join").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const joined = btn.classList.toggle("following");
    btn.textContent = joined ? "参加中" : "参加する";
    const members = btn.closest(".community-item").querySelector(".community-members");
    members.textContent = (parseCount(members) + (joined ? 1 : -1)).toLocaleString("ja-JP");
  });
});

/* ---------------- プレミアム（プラン選択のみ。購入はできない） ---------------- */
document.querySelectorAll(".billing-opt").forEach((opt) => {
  opt.addEventListener("click", () => {
    document.querySelectorAll(".billing-opt").forEach((o) => o.classList.toggle("active", o === opt));
    document.querySelectorAll(".plan-amount").forEach((a) => {
      a.textContent = a.dataset[opt.dataset.billing];
    });
  });
});
document.querySelectorAll(".plan-card").forEach((card) => {
  card.addEventListener("click", () => {
    document.querySelectorAll(".plan-card").forEach((c) => c.classList.toggle("selected", c === card));
    document.getElementById("premium-msg").textContent = "";
  });
});
document.getElementById("premium-buy").addEventListener("click", () => {
  const plan = document.querySelector(".plan-card.selected .plan-name").textContent;
  document.getElementById("premium-msg").textContent = `「${plan}」を選びました。授業用デモなので、実際の購入はできません。`;
});

/* ---------------- もっと見るメニュー・各所の移動ボタン ---------------- */
const moreBtn = document.getElementById("more-menu-btn");
const moreMenu = document.getElementById("more-menu");
moreBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!moreMenu.hidden) {
    moreMenu.hidden = true;
    return;
  }
  moreMenu.style.left = `${moreBtn.offsetLeft}px`;
  // 本家と同じく、ボタンの上に開く
  moreMenu.style.top = "auto";
  moreMenu.style.bottom = `${moreBtn.closest(".sidebar").clientHeight - moreBtn.offsetTop + 4}px`;
  moreMenu.hidden = false;
});
document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (!go) {
    if (!e.target.closest("#more-menu")) moreMenu.hidden = true;
    return;
  }
  moreMenu.hidden = true;
  const dest = go.dataset.go;
  if (dest === "edit-profile") {
    showView("profile");
    openEditProfile();
  } else if (dest === "about") {
    showToast("Y は授業用に作った架空のSNSです。書き換えた内容はF5で元に戻ります。");
  } else {
    showView(dest);
  }
});
