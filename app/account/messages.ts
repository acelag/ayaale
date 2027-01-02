/** What to say after coming back from a form, by the status in the address. */
export const messages: Record<string, string> = {
  sent: "",
  credentials: "The email or password didn’t match. Try again or request a sign-in code.",
  partner: "Use your business email to sign in to the Partner Portal.",
  verifyAgain: "Please sign in again before deleting your account.",
  weak: "Use at least 15 characters and no more than 72 bytes. Some characters use multiple bytes.",
  mismatch: "The passwords didn’t match. Enter them again.",
  rejected: "That password couldn’t be saved. Request another code and try a different password.",
  wrong: "That code didn’t work. Check it, or ask for a new email below.",
  tries: "Too many tries. Wait ten minutes and try again.",
  elsewhere:
    "That link only works in the browser that asked for it, and only once. Ask for a new email here and finish in this browser.",
  google: "Google sign-in is not enabled yet. Continue with email instead.",
  delivery: "We couldn’t send a link. Check the address or try again later.",
  limit: "Too many requests. Wait a few minutes before requesting a new link.",
  expired: "This sign-in has expired. Ask for a new email below.",
  email: "Enter a valid email address.",
  login: "That username or password isn’t right. Check it with the person who sent it.",
  closed: "Test logins have finished. You can make your own account below.",
  offline: "Sign-in is temporarily unavailable. Please try again.",
  kept: "Your details are saved.",
  number:
    "That phone number doesn’t look right, so we didn’t change it. Your other details are saved.",
  unkept: "We couldn’t save your details just now. Please try again.",
  deleted: "Your account has been deleted, with everything in it.",
  unconfirmed: "Nothing was deleted. Type the word “delete” to confirm.",
  undeleted:
    "We couldn’t delete everything just now. Your account is still here, so please try again.",
};
