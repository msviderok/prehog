import type { JSX } from 'solid-js'

export function PALogo(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="36" height="22" viewBox="0 0 36 22" fill="none" aria-label="PettersonApps Logo" {...props}>
      <path
        fill-rule="evenodd"
        clip-rule="evenodd"
        d="M27.771 1a8.229 8.229 0 00-8.228 8.229v12h3.771v-12a4.457 4.457 0 118.915 0v12H36v-12A8.229 8.229 0 0027.771 1z"
        fill="#fff"
      ></path>
      <path d="M25.886 13.686h3.771v3.771h-3.771v-3.771z" fill="#fff"></path>
      <path
        fill-rule="evenodd"
        clip-rule="evenodd"
        d="M16.457 9.229A8.229 8.229 0 008.228 1H0v3.771h8.228a4.457 4.457 0 110 8.915H0v3.771h8.228a8.228 8.228 0 008.229-8.228z"
        fill="#fff"
      ></path>
      <path fill="#fff" d="M0 9.914h3.771v11.314H0z"></path>
    </svg>
  )
}
