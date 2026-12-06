import type { FormEvent } from "react";
import Avatar from "@/components/ui/common/Avatar";
import type { AuthUser } from "@/store/useAuthStore";

interface Props {
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  message: string;
  submitting: boolean;
  onMessageChange: (message: string) => void;
  onSubmit: (event: FormEvent) => void;
}

const styles = {
  commentForm: "rk-card p-4 font-gabarito",
  commentComposer: "flex gap-3",
  composerBody: "min-w-0 flex-1",
  commentBox:
    "w-full min-h-[84px] resize-y rounded-btn border-[1.5px] border-border bg-app-bg px-3 py-2.5 text-[15px] leading-snug text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary",
  formFooter: "mt-2 flex items-center justify-between gap-3",
  formHint: "text-xs text-text-muted",
  submit: "rk-btn rk-btn-primary !h-9 !text-[14px] disabled:cursor-not-allowed disabled:opacity-50",
};

export default function CommentComposer({
  currentUser,
  isAuthenticated,
  message,
  submitting,
  onMessageChange,
  onSubmit,
}: Props) {
  return (
    <form className={styles.commentForm} onSubmit={onSubmit}>
      <div className={styles.commentComposer}>
        <Avatar src={currentUser?.profileImage} username={currentUser?.username ?? "User"} size="sm" />
        <div className={styles.composerBody}>
          <textarea
            value={message}
            onChange={(event) => onMessageChange(event.target.value)}
            className={styles.commentBox}
            maxLength={2000}
            placeholder={isAuthenticated ? "Write a comment" : "Log in to comment"}
            disabled={submitting || !isAuthenticated}
          />
          <div className={styles.formFooter}>
            <span className={styles.formHint}>{message.length} / 2000</span>
            <button
              type="submit"
              className={styles.submit}
              disabled={submitting || !isAuthenticated || message.trim().length === 0}
            >
              {submitting ? "Posting..." : "Comment"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
