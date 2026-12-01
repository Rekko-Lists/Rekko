import React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import PostCard from "../src/components/ui/feed/PostCard";
import CommentsVirtualList from "../src/components/ui/post-detail/CommentsVirtualList";
import PostDetailArticle from "../src/components/ui/post-detail/PostDetailArticle";
import "../src/index.css";

const image = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='100'%3E%3Crect width='200' height='100' fill='red'/%3E%3C/svg%3E";
const anime = [{ id: "1", title: "Anime", cover: image }];
const comment = (id: number): any => ({ commentId: id, message: "Comment", likes: 0, user: { username: "User" }, replies: id < 4 ? [comment(id + 1)] : [] });
const noop = () => {};
const longText = "https://example.com/" + "longunbrokenword".repeat(20);

createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    <div id="card" style={{ width: 356 }}>
      <PostCard post={{ id: "1", user: "User", text: "Post", time: "now", relatedAnimes: anime, userImage: image } as any} />
    </div>
    <div id="comments" style={{ width: 320 }}>
      <CommentsVirtualList comments={[comment(1)]} loadingMore={false} error={null} viewportRef={React.createRef()} onScroll={noop} onLike={noop} activeReplyId={4} onReply={noop} onSubmitReply={async () => {}} isAuthenticated />
    </div>
    <div id="detail" style={{ width: 320 }}>
      <PostDetailArticle post={{ title: longText, description: longText, createdAt: new Date().toISOString(), user: { username: "User" }, likes: 0 } as any} commentsTotal={0} relatedAnimes={[]} isAuthenticated={false} isOwner={false} onLike={noop} onShare={noop} onDelete={noop} onAnimeClick={noop} />
    </div>
  </MemoryRouter>,
);
