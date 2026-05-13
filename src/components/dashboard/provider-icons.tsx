import { SVGProps } from "react";

export function GmailIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path
        d="M3 6.5C3 5.67157 3.67157 5 4.5 5H6V18.5C6 19.3284 5.32843 20 4.5 20C3.67157 20 3 19.3284 3 18.5V6.5Z"
        fill="#4285F4"
      />
      <path
        d="M21 6.5C21 5.67157 20.3284 5 19.5 5H18V18.5C18 19.3284 18.6716 20 19.5 20C20.3284 20 21 19.3284 21 18.5V6.5Z"
        fill="#34A853"
      />
      <path
        d="M6 5L12 10L18 5V18.5C18 19.3284 17.3284 20 16.5 20H7.5C6.67157 20 6 19.3284 6 18.5V5Z"
        fill="#EA4335"
      />
      <path d="M6 5L12 10L18 5L12 10L6 5Z" fill="#C5221F" />
      <path
        d="M4.5 5C3.67157 5 3 5.67157 3 6.5C3 6.97 3.21 7.42 3.56 7.72L12 14L20.44 7.72C20.79 7.42 21 6.97 21 6.5C21 5.67157 20.3284 5 19.5 5H4.5Z"
        fill="#FBBC04"
      />
    </svg>
  );
}

export function OutlookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" fill="#0078D4" />
      <rect x="3" y="5" width="11" height="14" rx="2" fill="#106EBE" />
      <circle cx="8.5" cy="12" r="3" fill="white" />
      <circle cx="8.5" cy="12" r="1.4" fill="#0078D4" />
      <path d="M15 9.5H19V14.5H15.6L14 13V10.5L15 9.5Z" fill="white" />
    </svg>
  );
}
