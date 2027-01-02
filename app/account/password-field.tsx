"use client";
import Link from "next/link";
import SignInIcon from "./sign-in-icon";
import { useState } from "react";

export default function PasswordField({
  setup = false,
  confirm = false,
  recovery,
}: {
  setup?: boolean;
  confirm?: boolean;
  recovery?: string;
}) {
  const [visible, setVisible] = useState(false);
  const name = confirm ? "confirm" : "password";
  const label = confirm ? "Confirm password" : setup ? "New password" : "Password";
  return (
    <div className="si-password">
      <div className="si-label">
        <label htmlFor={name}>{label}</label>
        {recovery && <Link href={recovery}>Set or reset password</Link>}
      </div>
      <div className="si-input">
        <SignInIcon name="lock" />
        <input
          placeholder={
            setup
              ? confirm
                ? "Repeat your password"
                : "At least 15 characters"
              : "Enter your password"
          }
          name={name}
          id={name}
          type={visible ? "text" : "password"}
          required
          autoComplete={setup ? "new-password" : "current-password"}
          minLength={setup ? 15 : undefined}
          maxLength={setup ? 72 : 256}
          spellCheck={false}
          autoCapitalize="none"
        />
        <button
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          aria-controls={name}
          onClick={() => setVisible(!visible)}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M3 3L21 21" />}
          </svg>
        </button>
      </div>
    </div>
  );
}
