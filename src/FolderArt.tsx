// The import illustration uses the same folded tab as the app icon.
export function FolderArt() {
  return (
    <svg className="folder-art" viewBox="0 0 270 168" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="back" x2="0.6" y2="1">
          <stop stopColor="#589EFF" />
          <stop offset=".67" stopColor="#1E54E4" />
        </linearGradient>
        <linearGradient id="face" x1=".35" y1="0" x2=".52" y2="1">
          <stop stopColor="#7FB9FF" />
          <stop offset=".48" stopColor="#468BFF" />
          <stop offset="1" stopColor="#2464F5" />
        </linearGradient>
        <linearGradient id="page" x2=".2" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#D6E6FF" />
        </linearGradient>
        <radialGradient id="shade">
          <stop stopColor="#3367DA" stopOpacity=".25" />
          <stop offset="1" stopColor="#3367DA" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="135" cy="150" rx="91" ry="12" fill="url(#shade)" />
      <path
        d="M65 125C8 123 16 73 35 79C52 84 28 106 15 69M209 111C262 96 242 58 225 74C214 85 253 95 255 52"
        stroke="#96B8FF"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="4 6"
      />
      <path d="M37 42q11 0 11-13 1 13 12 13-12 1-12 13-1-12-11-13" fill="#659FFF" />
      <path
        d="M211 29q9 0 9-10 1 10 10 10-10 1-10 11-1-10-9-11M219 131q6 0 6-7 0 7 6 7-6 0-6 7 0-7-6-7"
        fill="#FFB942"
      />
      <circle cx="75" cy="16" r="3.6" fill="#FFCC64" />
      <circle cx="243" cy="114" r="3.3" fill="#A1C1FF" />
      <path
        d="m67 140-14-75q-2-11 10-11h38l11 11h74q12 0 13 11l2 60q0 13-11 13H78q-9 0-11-9Z"
        fill="url(#back)"
      />
      <g transform="rotate(-15 97 83)">
        <rect x="75" y="33" width="70" height="93" rx="6" fill="white" stroke="#AAC7FF" />
        <rect x="84" y="45" width="25" height="6" rx="2.5" fill="#FE776B" />
        <path d="M85 61h45M85 69h42M85 77h32" stroke="#C9D7ED" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="rotate(5 146 64)">
        <path
          d="M113 15h45l21 21v76q0 6-6 6h-60q-6 0-6-6V21q0-6 6-6Z"
          fill="url(#page)"
          stroke="#A2C2F8"
          strokeWidth="1.2"
        />
        <path d="m158 15 21 21h-16q-5 0-5-5Z" fill="#B7D4FF" />
        <path d="M120 35h24" stroke="#81AAFA" strokeWidth="5" strokeLinecap="round" />
        <path
          d="M120 46h44M120 55h33M120 64h38M120 73h44"
          stroke="#C0D4F5"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>
      <g transform="rotate(14 179 80)">
        <rect x="143" y="50" width="61" height="60" rx="6" fill="white" stroke="#9AC0F7" />
        <rect x="149" y="56" width="49" height="39" rx="3" fill="#D4EDFF" />
        <circle cx="185" cy="66" r="5" fill="#FFBC44" />
        <path d="m149 85 14-14q2-2 4 0l23 24h-41Z" fill="#33BB99" />
        <path d="m166 95 15-18q2-3 5 0l12 11v7Z" fill="#74D6B3" />
      </g>
      <path
        d="m67 136 2-52q0-7 8-7h37q5 0 9 4l8 8h74q8 0 7 8l-12 43q-2 9-12 9H78q-11 0-11-13Z"
        fill="url(#face)"
        stroke="#397DFA"
        strokeWidth="1.3"
      />
      <path
        d="m70 96 1-12q0-5 6-5h37q5 0 8 4l8 8h74q7 0 6 6"
        stroke="#ADCFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M125 120h21m-11-10v20" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".93" />
    </svg>
  )
}
