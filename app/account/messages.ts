/** What to say after coming back from a form, by the status in the address. */
export const messages: Record<string, string> = {
  sent: "",
  wrong: "That code didn’t work. Check it, or ask for a new email below.",
  tries: "Too many tries. Wait ten minutes, then ask for a new email.",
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
