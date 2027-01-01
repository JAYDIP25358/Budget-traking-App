import React, { useState } from "react";
import { Check, X } from "lucide-react";
import { UserProfile } from "../../types/budget";
import {
  GMAIL_ERROR_MESSAGE,
  GMAIL_HTML_PATTERN,
  GMAIL_INPUT_TITLE,
  handleGmailEmailPaste,
  isValidGmailEmail,
} from "../../utils/gmailValidation";

interface AdminProfileFormProps {
  adminUser: UserProfile;
  isSaving: boolean;
  onSave: (payload: {
    name: string;
    email: string;
    mobile: string;
    newPassword?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export const AdminProfileForm: React.FC<AdminProfileFormProps> = ({
  adminUser,
  isSaving,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(adminUser.name);
  const [email, setEmail] = useState(adminUser.email);
  const [mobile, setMobile] = useState(adminUser.mobile || "");
  const [newPassword, setNewPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    if (!isValidGmailEmail(email)) {
      setEmailError(GMAIL_ERROR_MESSAGE);
      return;
    }
    await onSave({
      name,
      email,
      mobile,
      newPassword: newPassword || undefined,
    });
    setNewPassword("");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            My Admin Account Info
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Admin ID: {adminUser.id} · Joined{" "}
            {new Date(adminUser.createdAt).toLocaleDateString()}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close my info panel"
          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Admin Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Admin Gmail
          </label>
          <input
            type="email"
            placeholder="name@gmail.com"
            pattern={GMAIL_HTML_PATTERN}
            title={GMAIL_INPUT_TITLE}
            value={email}
            onChange={(e) => {
              setEmailError(null);
              setEmail(e.target.value);
            }}
            onPaste={(e) =>
              handleGmailEmailPaste(e, email, setEmail, setEmailError, () =>
                setEmailError(null)
              )
            }
            required
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
          {emailError && (
            <p
              role="alert"
              className="text-[11px] text-red-600 dark:text-red-400 mt-1"
            >
              {emailError}
            </p>
          )}
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Mobile Number
          </label>
          <input
            type="tel"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="Optional"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
            New Password (optional)
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Leave blank to keep current"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] text-white cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{isSaving ? "Saving..." : "Update My Info"}</span>
        </button>
      </div>
    </form>
  );
};
