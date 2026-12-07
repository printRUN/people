const CHARACTER_SVG = `
<svg id="character-svg" class="character-svg" viewBox="0 0 380 330" role="img" aria-label="阿念，一个坐在书上的小小人" data-sprout="1">
  <defs>
    <linearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F8D9B8"/>
      <stop offset="1" stop-color="#EEC6A2"/>
    </linearGradient>
    <linearGradient id="hairGrad" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#574137"/>
      <stop offset="1" stop-color="#3E2C26"/>
    </linearGradient>
    <linearGradient id="sweaterGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#879576"/>
      <stop offset="1" stop-color="#6E7C5C"/>
    </linearGradient>
    <linearGradient id="scarfGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#CB7053"/>
      <stop offset="1" stop-color="#AE563E"/>
    </linearGradient>
    <linearGradient id="bookBottom" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#B46A4D"/>
      <stop offset="1" stop-color="#95513B"/>
    </linearGradient>
    <linearGradient id="bookMiddle" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6A8273"/>
      <stop offset="1" stop-color="#50675A"/>
    </linearGradient>
    <linearGradient id="bookTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#DFB767"/>
      <stop offset="1" stop-color="#C89A4D"/>
    </linearGradient>
    <linearGradient id="cushionGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#EEDFC5"/>
      <stop offset="1" stop-color="#DCC7A6"/>
    </linearGradient>
    <linearGradient id="mugGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#F5EAD7"/>
      <stop offset="0.55" stop-color="#EADCC1"/>
      <stop offset="1" stop-color="#D7C3A2"/>
    </linearGradient>
    <radialGradient id="sceneHalo" cx="50%" cy="52%" r="55%">
      <stop offset="0" stop-color="#F7DCA9" stop-opacity="0.28"/>
      <stop offset="0.65" stop-color="#EAC994" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#EAC994" stop-opacity="0"/>
    </radialGradient>
    <filter id="softBlur" x="-40%" y="-120%" width="180%" height="340%">
      <feGaussianBlur stdDeviation="7"/>
    </filter>
    <filter id="bookShadow" x="-30%" y="-40%" width="160%" height="200%">
      <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#5B4130" flood-opacity="0.18"/>
    </filter>
  </defs>

  <ellipse class="scene-halo" cx="190" cy="180" rx="180" ry="150" fill="url(#sceneHalo)"/>
  <ellipse id="ground-shadow" cx="190" cy="326" rx="126" ry="10" fill="#5A4130" opacity="0.18" filter="url(#softBlur)"/>

  <g id="habitat-decor" aria-hidden="true">
    <g class="habitat-cloud">
      <path d="M54 318c-9 0-16-7-16-15 0-10 9-17 19-16 3-10 12-17 23-17 12 0 22 8 24 19 8-4 18 2 18 11 0 10-8 18-18 18Z" fill="#EFF3EB" stroke="#6C7A6A" stroke-width="1.6" opacity="0.8"/>
      <path d="M286 323c-7 0-13-6-13-13 0-8 7-14 15-14 3-8 10-13 19-13 10 0 18 7 19 16 7-3 14 2 14 9 0 8-7 15-15 15Z" fill="#EFF3EB" stroke="#6C7A6A" stroke-width="1.4" opacity="0.55"/>
      <circle cx="78" cy="282" r="2" fill="#D7BA77"/>
      <circle cx="302" cy="286" r="1.5" fill="#D7BA77"/>
    </g>
    <g class="habitat-moss">
      <path d="M72 326c10-15 28-16 40-3 9-11 27-10 34 3-21 8-57 8-74 0Z" fill="var(--char-leaf,#839368)" stroke="#46553C" stroke-width="1.6" opacity="0.85"/>
      <path d="M78 317c-2-13 5-20 11-22M86 316c2-10 9-14 15-14M302 325c9-12 24-13 34-2 8-8 20-7 27 2-18 7-48 7-61 0Z" fill="none" stroke="var(--char-leaf,#839368)" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
      <path d="M318 294c0-7 7-7 7 0 0 4-3 7-7 7-4 0-7-3-7-7 0-7 7-7 7 0Z" fill="#D9A36B" stroke="#6A4B38" stroke-width="1.2"/>
    </g>
    <g class="habitat-desk">
      <path d="M40 326h300v10H40Z" fill="#B58A5E" stroke="#4B3829" stroke-width="1.8"/>
      <path d="M54 324h274" stroke="#D7B788" stroke-width="2" opacity="0.7"/>
      <path d="M330 305l10-16 4 3-10 16Z" fill="#D7B24D" stroke="#4B3829" stroke-width="1.2"/>
      <path d="M340 289l4 3" stroke="#4B3829" stroke-width="1.2"/>
    </g>
  </g>

  <g id="book-stack" filter="url(#bookShadow)">
    <g id="book-bottom" transform="rotate(-0.8 190 314)">
      <rect x="84" y="302" width="216" height="24" rx="7" data-part="book1" fill="url(#bookBottom)" stroke="#3E2C25" stroke-width="2"/>
      <path d="M288 305c8 0 8 18 0 18" fill="#F1DFC1" stroke="#3E2C25" stroke-width="1.6"/>
      <path d="M94 309h172" stroke="#7B402F" stroke-width="1.3" opacity="0.55"/>
      <path d="M94 318h150" stroke="#7B402F" stroke-width="1.1" opacity="0.4"/>
      <path d="M106 306v16M254 306v16" stroke="#E7C9A8" stroke-width="1" opacity="0.25"/>
    </g>
    <g id="book-middle" transform="rotate(1.4 190 292)">
      <rect x="100" y="281" width="190" height="22" rx="6" data-part="book2" fill="url(#bookMiddle)" stroke="#3E2C25" stroke-width="2"/>
      <path d="M282 284c7 0 8 16 0 16" fill="#F1DFC1" stroke="#3E2C25" stroke-width="1.5"/>
      <path d="M110 287h160" stroke="#8CA091" stroke-width="1.1" opacity="0.55"/>
      <path d="M110 296h112" stroke="#8CA091" stroke-width="1" opacity="0.4"/>
      <circle cx="266" cy="292" r="2.2" fill="#D9C5A5" opacity="0.8"/>
    </g>
    <g id="book-top" transform="rotate(-0.4 190 271)">
      <rect x="120" y="262" width="160" height="20" rx="6" data-part="book3" fill="url(#bookTop)" stroke="#3E2C25" stroke-width="2"/>
      <path d="M272 265c7 0 7 14 0 14" fill="#F1DFC1" stroke="#3E2C25" stroke-width="1.5"/>
      <path d="M130 268h132" stroke="#A87831" stroke-width="1.1" opacity="0.55"/>
      <path d="M130 276h86" stroke="#A87831" stroke-width="1" opacity="0.4"/>
    </g>
  </g>

  <g id="cushion">
    <path d="M140 260c0-8 7-14 15-14h70c8 0 15 6 15 14v5c0 8-7 12-15 12h-70c-8 0-15-4-15-12v-5Z" data-part="paper" fill="url(#cushionGrad)" stroke="#3E2C25" stroke-width="2"/>
    <path d="M147 262c22 4 64 4 86 0" stroke="#BFA783" stroke-width="1.2" fill="none" opacity="0.8"/>
    <circle cx="155" cy="269" r="1.6" fill="#B99C73"/>
    <circle cx="225" cy="269" r="1.6" fill="#B99C73"/>
    <path d="M178 272c5 3 19 3 24 0" stroke="#C7AE88" stroke-width="1" fill="none" opacity="0.8"/>
  </g>

  <g id="plant-prop">
    <ellipse cx="266" cy="261" rx="23" ry="5" fill="#4B392C" opacity="0.14"/>
    <g id="bean-jar">
      <path d="M248 237h34v20c0 5-4 8-8 8h-18c-4 0-8-3-8-8v-20Z" fill="#D9E7DE" fill-opacity="0.58" stroke="#466258" stroke-width="1.8"/>
      <path d="M248 247h34v10c0 5-4 8-8 8h-18c-4 0-8-3-8-8v-10Z" fill="#8CB8AC" fill-opacity="0.34"/>
      <path d="M250 239h30" stroke="#F4FBF6" stroke-width="2" opacity="0.65"/>
      <ellipse cx="265" cy="233" rx="17" ry="5" fill="#C9B58E" stroke="#3E2C25" stroke-width="1.6"/>
      <path d="M265 234v-13" stroke="#536644" stroke-width="2.2" stroke-linecap="round"/>
      <g class="bean-leaf leaf-1" transform="rotate(-22 266 221)">
        <path data-part="leaf" d="M265 224c-9-2-14-8-12-14 6-2 13 3 14 10" fill="#839368" stroke="#415238" stroke-width="1.5"/>
      </g>
      <g class="bean-leaf leaf-2" transform="rotate(24 266 214)">
        <path data-part="leaf" d="M265 216c9-4 15-10 12-16-7-1-13 5-14 12" fill="#9AA976" stroke="#415238" stroke-width="1.5"/>
      </g>
      <g class="bean-leaf leaf-3" transform="rotate(-6 266 205)">
        <path data-part="leaf" d="M265 207c-5-6-4-14 2-17 5 4 5 12 1 16" fill="#B0BC87" stroke="#415238" stroke-width="1.5"/>
      </g>
      <circle cx="265" cy="233" r="2.3" fill="#897449"/>
      <path d="M254 256h22" stroke="#F4F9F5" stroke-width="1.2" opacity="0.6"/>
    </g>
  </g>

  <g id="mug-prop">
    <ellipse cx="101" cy="280" rx="20" ry="4.5" fill="#4B392C" opacity="0.14"/>
    <g id="mug">
      <path d="M86 249h30v22c0 6-5 9-11 9h-8c-6 0-11-3-11-9v-22Z" fill="url(#mugGrad)" stroke="#3E2C25" stroke-width="2"/>
      <path d="M86 254h30" stroke="#B96B4E" stroke-width="3" opacity="0.9"/>
      <path d="M86 262h30" stroke="#D8C6A8" stroke-width="1.2" opacity="0.8"/>
      <path d="M116 254c9-1 12 4 10 9-1 4-5 6-10 5" fill="none" stroke="#3E2C25" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="101" cy="249" rx="15" ry="4.2" fill="#FBF2E2" stroke="#3E2C25" stroke-width="1.8"/>
      <ellipse cx="101" cy="249" rx="11" ry="2.6" fill="#9A5A43" opacity="0.55"/>
      <g class="steam">
        <path d="M94 241c-4-5 3-7-1-13" fill="none" stroke="#8F7A67" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
        <path d="M103 240c-3-6 4-8 0-14" fill="none" stroke="#8F7A67" stroke-width="1.4" stroke-linecap="round" opacity="0.38"/>
      </g>
    </g>
  </g>

  <g id="character-root">
    <g id="legs">
      <g id="leg-left">
        <path d="M162 249c-5 18-8 33-8 47l1 6h22l2-8c1-17 2-33 5-45Z" fill="#66594C" stroke="#3E2C25" stroke-width="2" stroke-linejoin="round"/>
        <path d="M158 296h22l-1 10h-23Z" fill="#EFE1C8" stroke="#3E2C25" stroke-width="1.8"/>
        <path d="M156 304c-1 5 1 9 5 10h17c5 0 8-3 8-8v-3h-30Z" fill="#6E4436" stroke="#3E2C25" stroke-width="2"/>
        <path d="M164 310h17" stroke="#94614C" stroke-width="1.3" opacity="0.8"/>
        <path d="M162 264c4 3 11 3 15 1" stroke="#51473C" stroke-width="1.1" fill="none" opacity="0.7"/>
      </g>
      <g id="leg-right">
        <path d="M218 249c5 18 8 33 8 47l-1 6h-22l-2-8c-1-17-2-33-5-45Z" fill="#66594C" stroke="#3E2C25" stroke-width="2" stroke-linejoin="round"/>
        <path d="M200 296h22l1 10h-23Z" fill="#EFE1C8" stroke="#3E2C25" stroke-width="1.8"/>
        <path d="M198 304c-1 5 1 9 5 10h17c5 0 8-3 8-8v-3h-30Z" fill="#6E4436" stroke="#3E2C25" stroke-width="2"/>
        <path d="M206 310h17" stroke="#94614C" stroke-width="1.3" opacity="0.8"/>
        <path d="M203 264c4 2 11 2 15-1" stroke="#51473C" stroke-width="1.1" fill="none" opacity="0.7"/>
      </g>
    </g>

    <g id="body-group">
      <path id="neck" d="M177 164h26v19h-26Z" fill="#E9BE99" stroke="#3E2C25" stroke-width="1.8"/>
      <path d="M177 174c8 5 18 5 26 0" fill="none" stroke="#D5A680" stroke-width="1.4"/>

      <g id="torso">
        <path d="M190 172c-21 0-38 8-46 22-9 17-13 41-10 54 10 8 88 8 112 2 2-17-1-42-11-57-8-14-24-21-45-21Z" data-part="outfit" fill="url(#sweaterGrad)" stroke="#3E2C25" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M152 181c-8 15-12 39-10 54" fill="none" stroke="#97A485" stroke-width="1.2" opacity="0.55"/>
        <path d="M236 185c7 15 9 34 8 51" fill="none" stroke="#5D6A4E" stroke-width="1.2" opacity="0.4"/>
        <path d="M139 250c31 7 76 8 107 2" fill="none" stroke="#556246" stroke-width="2" opacity="0.7"/>
        <path d="M141 246c28 6 72 7 104 2" fill="none" stroke="#A0AC8D" stroke-width="1" opacity="0.35"/>
        <path d="M170 231c11 5 31 5 42 0" fill="none" stroke="#647253" stroke-width="1.2" opacity="0.55"/>
        <path d="M175 220h30" stroke="#718061" stroke-width="1" opacity="0.5"/>
        <circle cx="184" cy="204" r="2.3" fill="#D9C9A9" stroke="#3E2C25" stroke-width="1"/>
        <circle cx="184" cy="216" r="2.3" fill="#D9C9A9" stroke="#3E2C25" stroke-width="1"/>
      </g>

      <path id="collar" d="M169 171c7 8 35 8 42 0l4 7c-13 10-37 10-50 0Z" fill="#F1E4CC" stroke="#3E2C25" stroke-width="1.8"/>
      <g id="scarf">
        <path data-part="accent" d="M157 173c17 8 48 8 65-1l3 10c-19 11-50 11-70 0Z" fill="url(#scarfGrad)" stroke="#3E2C25" stroke-width="1.8"/>
        <path id="scarf-tail" data-part="accent" d="M161 182c-3 11-7 22-15 30-2 3 0 6 3 6 12-5 22-17 25-29Z" fill="url(#scarfGrad)" stroke="#3E2C25" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M151 208c5 0 9-2 13-6M150 214c4-1 8-3 11-6" stroke="#E39A7C" stroke-width="1.2" opacity="0.6"/>
        <path d="M168 177c12 3 27 3 39 0" stroke="#E49B7F" stroke-width="1.2" opacity="0.6"/>
      </g>

      <g id="arm-left">
        <path d="M146 183c-11 9-17 27-15 39 1 6 6 11 12 11 7 0 12-5 14-12 2-12 6-24 12-31Z" data-part="outfit" fill="url(#sweaterGrad)" stroke="#3E2C25" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M136 217c4-8 8-17 11-26" fill="none" stroke="#5D6A4E" stroke-width="1.1" opacity="0.5"/>
        <path d="M131 225c5 3 10 2 15-3" fill="none" stroke="#535F45" stroke-width="1.6" opacity="0.8"/>
        <path d="M148 232c5-3 8-2 11 1 3 3 1 7-3 8-5 1-8-2-9-4-1-2 0-4 1-5Z" fill="#EFC6A1" stroke="#3E2C25" stroke-width="1.8"/>
        <path d="M151 236c2-1 4-1 5 1" fill="none" stroke="#D5A680" stroke-width="1"/>
      </g>
      <g id="arm-right">
        <path d="M234 183c11 9 17 27 15 39-1 6-6 11-12 11-7 0-12-5-14-12-2-12-6-24-12-31Z" data-part="outfit" fill="url(#sweaterGrad)" stroke="#3E2C25" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M244 217c-4-8-8-17-11-26" fill="none" stroke="#5D6A4E" stroke-width="1.1" opacity="0.5"/>
        <path d="M249 225c-5 3-10 2-15-3" fill="none" stroke="#535F45" stroke-width="1.6" opacity="0.8"/>
        <path d="M232 232c-5-3-8-2-11 1-3 3-1 7 3 8 5 1 8-2 9-4 1-2 0-4-1-5Z" fill="#EFC6A1" stroke="#3E2C25" stroke-width="1.8"/>
        <path d="M229 236c-2-1-4-1-5 1" fill="none" stroke="#D5A680" stroke-width="1"/>
      </g>

      <g id="head-group">
        <g id="head-inner">
          <ellipse id="ear-left" cx="130" cy="126" rx="9" ry="13" fill="#EDC39E" stroke="#3E2C25" stroke-width="1.8"/>
          <ellipse id="ear-right" cx="250" cy="126" rx="9" ry="13" fill="#EDC39E" stroke="#3E2C25" stroke-width="1.8"/>
          <ellipse cx="130" cy="127" rx="4" ry="7" fill="#DBA77E" opacity="0.55"/>
          <ellipse cx="250" cy="127" rx="4" ry="7" fill="#DBA77E" opacity="0.55"/>

          <path id="hair-back" data-part="hair" d="M123 112c-2-47 24-80 67-80s69 33 67 80c0 24-6 46-14 59-4-18-6-33-10-45-14 12-28 14-41 8-12 8-28 6-38-4-8 10-16 12-22 4-3 13-5 25-7 37-7-15-9-35-9-59Z" fill="url(#hairGrad)" stroke="#3E2C25" stroke-width="2.2" stroke-linejoin="round"/>
          <path id="hair-side-left" data-part="hair" d="M132 98c-8 19-7 45 2 64-8-10-14-28-12-47 1-8 4-14 10-17Z" fill="#4B352C" stroke="#3E2C25" stroke-width="1.8" stroke-linejoin="round"/>
          <path id="hair-side-right" data-part="hair" d="M248 98c8 19 7 45-2 64 8-10 14-28 12-47-1-8-4-14-10-17Z" fill="#4B352C" stroke="#3E2C25" stroke-width="1.8" stroke-linejoin="round"/>

          <path id="face" d="M190 53c35 0 60 25 60 62 0 36-25 63-60 64-35-1-60-28-60-64 0-37 25-62 60-62Z" fill="url(#skinGrad)" stroke="#3E2C25" stroke-width="2.2"/>
          <path d="M146 140c-11-1-17-8-16-17 1-6 5-9 10-9" fill="#EEC49F" stroke="#3E2C25" stroke-width="1.8"/>
          <path d="M234 140c11-1 17-8 16-17-1-6-5-9-10-9" fill="#EEC49F" stroke="#3E2C25" stroke-width="1.8"/>

          <g id="fringe">
            <path d="M132 105c3-33 24-53 58-53 36 0 58 20 61 54-9-10-19-14-31-9-7-15-21-19-33-9-8-9-23-7-31 6-10-7-19-3-24 11Z" data-part="hair" fill="url(#hairGrad)" stroke="#3E2C25" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M157 63c-8 9-13 22-15 37M187 53c-4 13-5 29-2 45M219 59c7 12 10 27 11 40" fill="none" stroke="#715447" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>
            <path d="M146 88c7-15 18-24 31-28" fill="none" stroke="#8A6B59" stroke-width="1.2" stroke-linecap="round" opacity="0.4"/>
          </g>
          <path id="ahoge" data-part="hair-line" d="M199 48c3-16 17-25 26-16 8 8 1 20-9 19" fill="none" stroke="#4A342B" stroke-width="4" stroke-linecap="round"/>
          <path d="M146 83c2-9 9-15 17-16" fill="none" stroke="#7D5D4E" stroke-width="1.3" stroke-linecap="round" opacity="0.4"/>
          <g id="hair-clip" transform="rotate(-18 145 90)">
            <path d="M139 90c5-4 10-4 13 0-5 5-10 5-13 0Z" fill="#D8A953" stroke="#3E2C25" stroke-width="1.2"/>
            <path d="M144 86v8" stroke="#8C6630" stroke-width="1"/>
          </g>

          <g id="brows">
            <path class="brow-default" d="M151 112c7-5 15-5 22-1" fill="none" stroke="#4A342B" stroke-width="2.7" stroke-linecap="round"/>
            <path class="brow-default" d="M207 111c7-4 15-4 22 1" fill="none" stroke="#4A342B" stroke-width="2.7" stroke-linecap="round"/>
            <path class="brow-sad" d="M151 108c7 4 15 5 22 2" fill="none" stroke="#4A342B" stroke-width="2.5" stroke-linecap="round"/>
            <path class="brow-sad" d="M207 110c7-3 15-2 22-2" fill="none" stroke="#4A342B" stroke-width="2.5" stroke-linecap="round"/>
            <path class="brow-raised" d="M151 108c7-6 16-6 23-1" fill="none" stroke="#4A342B" stroke-width="2.5" stroke-linecap="round"/>
            <path class="brow-raised" d="M207 105c7-7 16-6 23 0" fill="none" stroke="#4A342B" stroke-width="2.5" stroke-linecap="round"/>
          </g>

          <g id="eyes-open">
            <g class="eye-open eye-left">
              <ellipse cx="162" cy="133" rx="11.5" ry="13" fill="#FFF9EE" stroke="#3E2C25" stroke-width="2"/>
              <g id="pupil-left">
                <ellipse cx="163" cy="134" rx="6.6" ry="8.2" fill="#674536"/>
                <ellipse cx="163" cy="135" rx="3.9" ry="5" fill="#2E211C"/>
                <circle cx="160.8" cy="130.8" r="2.1" fill="#FFF9EE"/>
                <circle cx="165.7" cy="137.2" r="1.1" fill="#F4D8C3" opacity="0.9"/>
              </g>
              <path d="M149.5 126c7-5 18-4 24 2" fill="none" stroke="#3E2C25" stroke-width="2.8" stroke-linecap="round"/>
              <path d="M149.5 126c7-5 18-4 24 2" fill="none" stroke="#3E2C25" stroke-width="1.2" stroke-linecap="round" opacity="0.5"/>
              <path d="M151 141c6 4 16 4 22 0" fill="none" stroke="#DCC6B0" stroke-width="1" opacity="0.7"/>
            </g>
            <g class="eye-open eye-right">
              <ellipse cx="218" cy="133" rx="11.5" ry="13" fill="#FFF9EE" stroke="#3E2C25" stroke-width="2"/>
              <g id="pupil-right">
                <ellipse cx="217" cy="134" rx="6.6" ry="8.2" fill="#674536"/>
                <ellipse cx="217" cy="135" rx="3.9" ry="5" fill="#2E211C"/>
                <circle cx="214.8" cy="130.8" r="2.1" fill="#FFF9EE"/>
                <circle cx="219.7" cy="137.2" r="1.1" fill="#F4D8C3" opacity="0.9"/>
              </g>
              <path d="M207.5 128c7-6 18-7 25-2" fill="none" stroke="#3E2C25" stroke-width="2.8" stroke-linecap="round"/>
              <path d="M207.5 128c7-6 18-7 25-2" fill="none" stroke="#3E2C25" stroke-width="1.2" stroke-linecap="round" opacity="0.5"/>
              <path d="M209 141c6 4 16 4 22 0" fill="none" stroke="#DCC6B0" stroke-width="1" opacity="0.7"/>
            </g>
          </g>

          <g class="eye-happy">
            <path d="M151 135c6-8 16-8 22 0" fill="none" stroke="#3E2C25" stroke-width="3.2" stroke-linecap="round"/>
            <path d="M207 135c6-8 16-8 22 0" fill="none" stroke="#3E2C25" stroke-width="3.2" stroke-linecap="round"/>
          </g>
          <g class="eye-sleep">
            <path d="M150 134c7 6 17 6 24 0" fill="none" stroke="#3E2C25" stroke-width="2.8" stroke-linecap="round"/>
            <path d="M206 134c7 6 17 6 24 0" fill="none" stroke="#3E2C25" stroke-width="2.8" stroke-linecap="round"/>
            <path d="M151 143c7 2 15 2 22 0" fill="none" stroke="#D5A680" stroke-width="1" opacity="0.6"/>
            <path d="M207 143c7 2 15 2 22 0" fill="none" stroke="#D5A680" stroke-width="1" opacity="0.6"/>
          </g>

          <g id="nose">
            <path d="M190 143c3 3 2 5-1 6" fill="none" stroke="#C58F6F" stroke-width="1.6" stroke-linecap="round"/>
          </g>

          <g id="mouths">
            <path class="mouth-soft" d="M182 158c5 5 11 5 16 0" fill="none" stroke="#6C4038" stroke-width="2.2" stroke-linecap="round"/>
            <path class="mouth-happy" d="M177 154c4 10 22 10 26 0 2 8-5 14-13 14s-15-6-13-14Z" fill="#7A4039" stroke="#4A2E29" stroke-width="1.5" stroke-linejoin="round"/>
            <path class="mouth-happy" d="M183 165c4 3 10 3 14 0" fill="none" stroke="#D98780" stroke-width="2" stroke-linecap="round"/>
            <ellipse class="mouth-open" cx="190" cy="161" rx="5" ry="6.5" fill="#7A4039" stroke="#4A2E29" stroke-width="1.4"/>
            <path class="mouth-flat" d="M183 160h14" fill="none" stroke="#6C4038" stroke-width="2" stroke-linecap="round"/>
            <path class="mouth-sad" d="M183 163c4-4 10-4 14 0" fill="none" stroke="#6C4038" stroke-width="2.1" stroke-linecap="round"/>
          </g>

          <ellipse class="blush" cx="146" cy="150" rx="12" ry="6.5" fill="#E99780" opacity="0.3"/>
          <ellipse class="blush" cx="234" cy="150" rx="12" ry="6.5" fill="#E99780" opacity="0.3"/>
          <path d="M151 159c3 1 6 2 9 2M229 161c-3 1-6 1-8 0" fill="none" stroke="#D9A37F" stroke-width="1" opacity="0.4"/>

          <g id="form-cat" class="form-mark">
            <path data-part="hair" d="M129 76 124 34 160 50Z" fill="url(#hairGrad)" stroke="#3E2C25" stroke-width="2.6" stroke-linejoin="round"/>
            <path data-part="hair" d="M251 76 256 34 220 50Z" fill="url(#hairGrad)" stroke="#3E2C25" stroke-width="2.6" stroke-linejoin="round"/>
            <path data-part="accent-soft" d="M134 65 132 45 151 55Z" fill="#E7A38A" opacity="0.8"/>
            <path data-part="accent-soft" d="M246 65 248 45 229 55Z" fill="#E7A38A" opacity="0.8"/>
          </g>

          <g id="form-deer" class="form-mark">
            <path d="M148 50c-15-6-18-22-12-33 6 3 8 9 8 14 3-8 9-13 15-14 0 8-4 14-10 18M232 50c15-6 18-22 12-33-6 3-8 9-8 14-3-8-9-13-15-14 0 8 4 14 10 18" fill="none" stroke="#6A5138" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <ellipse cx="132" cy="68" rx="17" ry="9" transform="rotate(-32 132 68)" fill="url(#hairGrad)" stroke="#3E2C25" stroke-width="2"/>
            <ellipse cx="248" cy="68" rx="17" ry="9" transform="rotate(32 248 68)" fill="url(#hairGrad)" stroke="#3E2C25" stroke-width="2"/>
            <ellipse data-part="accent-soft" cx="132" cy="68" rx="10" ry="4" transform="rotate(-32 132 68)" fill="#E7A38A" opacity="0.65"/>
            <ellipse data-part="accent-soft" cx="248" cy="68" rx="10" ry="4" transform="rotate(32 248 68)" fill="#E7A38A" opacity="0.65"/>
          </g>

          <g id="form-spirit" class="form-mark">
            <ellipse data-part="halo" cx="190" cy="22" rx="49" ry="10" fill="none" stroke="#D3A455" stroke-width="2" opacity="0.75"/>
            <path data-part="spark" d="M190 8l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#EBCB8A" opacity="0.8"/>
            <circle data-part="spark" cx="135" cy="37" r="2.2" fill="#EBCB8A" opacity="0.65"/>
            <circle data-part="spark" cx="247" cy="33" r="1.6" fill="#EBCB8A" opacity="0.55"/>
          </g>

          <g id="acc-star" class="accessory-mark">
            <path data-part="star" d="M143 83l2.8 7.7 8.2.7-6.2 5.3 1.9 8-6.7-4.4-6.8 4.4 2-8-6.2-5.3 8.2-.7Z" fill="#D3A455" stroke="#5B442B" stroke-width="1.2"/>
          </g>

          <g id="acc-flower" class="accessory-mark">
            <circle cx="239" cy="88" r="5.4" fill="#EBC3B0" stroke="#5B442B" stroke-width="1.1"/>
            <circle cx="246" cy="82" r="3.7" fill="#E7A38A" stroke="#5B442B" stroke-width="1"/>
            <circle cx="247" cy="91" r="3.6" fill="#F2D3A8" stroke="#5B442B" stroke-width="1"/>
            <circle cx="239" cy="88" r="1.8" fill="#D3A455"/>
          </g>

          <g id="acc-glasses" class="accessory-mark" fill="rgba(255,255,255,0.08)">
            <circle cx="162" cy="133" r="17" stroke="#5B4434" stroke-width="2.2"/>
            <circle cx="218" cy="133" r="17" stroke="#5B4434" stroke-width="2.2"/>
            <path d="M179 131c6-3 13-3 19 0M145 130c-4 1-6 4-6 8M235 130c4 1 6 4 6 8" fill="none" stroke="#5B4434" stroke-width="2" stroke-linecap="round"/>
            <path d="M151 124c4-4 11-5 17-2" fill="none" stroke="#FFF9EE" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>
          </g>

          <g id="acc-bell" class="accessory-mark">
            <path d="M170 171c9 6 31 6 40 0" fill="none" stroke="#6B4D36" stroke-width="1.5" opacity="0.7"/>
            <circle cx="190" cy="181" r="5" fill="#D3A455" stroke="#5B442B" stroke-width="1.2"/>
            <path d="M187 181h6M190 184v1.5" stroke="#5B442B" stroke-width="1"/>
          </g>

        </g>
      </g>
    </g>
  </g>

  <g id="decor" aria-hidden="true">
    <g class="sparkles">
      <path d="M92 118l2.2 6.3 6.3 2.2-6.3 2.2L92 135l-2.2-6.3-6.3-2.2 6.3-2.2Z" fill="#E4B564" opacity="0.65"/>
      <path d="M300 88l1.6 4.6 4.6 1.6-4.6 1.6-1.6 4.6-1.6-4.6-4.6-1.6 4.6-1.6Z" fill="#D8A953" opacity="0.5"/>
      <path d="M317 168l1.3 3.8 3.8 1.3-3.8 1.3-1.3 3.8-1.3-3.8-3.8-1.3 3.8-1.3Z" fill="#C88F6C" opacity="0.45"/>
    </g>
    <g id="zzz" class="zzz">
      <path d="M258 72h12l-12 14h12" fill="none" stroke="#7E6D5D" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M277 48h9l-9 10h9" fill="none" stroke="#7E6D5D" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>
      <path d="M292 30h7l-7 8h7" fill="none" stroke="#7E6D5D" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>
    </g>
    <g id="paper-crane" class="paper-crane">
      <path d="M300 248l17-12-3 15 9 4-16 2-7 9 1-11-8-3Z" fill="#F6EAD6" stroke="#5C4B3C" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M314 236l6 15M300 248l6 7" fill="none" stroke="#C8B18E" stroke-width="1"/>
    </g>
  </g>

  <g id="hit-zones">
    <rect class="pet-hit" x="112" y="34" width="156" height="292" rx="46" fill="transparent" pointer-events="all" data-hit="pet"/>
    <ellipse class="pet-hit" cx="190" cy="118" rx="74" ry="92" fill="transparent" pointer-events="all" data-hit="pet"/>
    <rect class="pet-hit" x="128" y="168" width="124" height="98" rx="42" fill="transparent" pointer-events="all" data-hit="pet"/>
    <rect class="pet-hit" x="112" y="248" width="170" height="74" rx="30" fill="transparent" pointer-events="all" data-hit="pet"/>
    <ellipse class="pet-hit" cx="101" cy="262" rx="30" ry="28" fill="transparent" pointer-events="all" data-hit="tea"/>
    <ellipse class="pet-hit" cx="266" cy="233" rx="30" ry="38" fill="transparent" pointer-events="all" data-hit="sprout"/>
  </g>
</svg>
`;

function createParticleLayer() {
  let layer = document.getElementById('fx-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'fx-layer';
    layer.className = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.getElementById('scene')?.appendChild(layer);
  }
  return layer;
}

const PARTICLES = {
  hearts: ['♥', '♡', '·'],
  sparkles: ['✦', '✧', '·'],
  steam: ['·', '°'],
  motes: ['·', '˚', '·'],
};

export function mountCharacter(host, appRoot) {
  host.innerHTML = CHARACTER_SVG;
  const svg = host.querySelector('#character-svg');
  const pupilLeft = host.querySelector('#pupil-left');
  const pupilRight = host.querySelector('#pupil-right');
  const layer = createParticleLayer();
  let gaze = { x: 0, y: 0 };
  let expressionTimer = null;

  function setExpression(expression = 'soft') {
    const safe = ['soft', 'happy', 'shy', 'curious', 'thinking', 'sleepy', 'sad', 'playful'].includes(
      expression,
    )
      ? expression
      : 'soft';
    appRoot.dataset.expression = safe;
    if (safe === 'happy' || safe === 'playful') {
      setGaze(0, 0);
    } else if (safe === 'sleepy' || safe === 'sad') {
      setGaze(0, 1.5);
    }
  }

  function setGaze(x, y) {
    gaze = {
      x: Math.max(-2.8, Math.min(2.8, Number(x) || 0)),
      y: Math.max(-2.4, Math.min(2.4, Number(y) || 0)),
    };
    const transform = `translate(${gaze.x.toFixed(2)} ${gaze.y.toFixed(2)})`;
    if (pupilLeft) pupilLeft.setAttribute('transform', transform);
    if (pupilRight) pupilRight.setAttribute('transform', transform);
  }

  function lookAt(clientX, clientY) {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const localX = ((clientX - rect.left) / rect.width) * 380;
    const localY = ((clientY - rect.top) / rect.height) * 330;
    const dx = (localX - 190) / 90;
    const dy = (localY - 132) / 90;
    setGaze(dx * 2.6, dy * 2.2);
  }

  function lookCenter() {
    setGaze(0, 0);
  }

  function setSprout(stage = 1) {
    const value = Math.max(0, Math.min(4, Number(stage) || 0));
    svg.dataset.sprout = String(value);
  }

  function setSteam(on) {
    svg.classList.toggle('steam-on', Boolean(on));
  }

  function setCrane(on) {
    svg.classList.toggle('has-crane', Boolean(on));
  }

  function setDragging(on) {
    appRoot.classList.toggle('is-dragging', Boolean(on));
  }

  function playGesture(gesture = 'idle', duration = 900) {
    if (expressionTimer) window.clearTimeout(expressionTimer);
    appRoot.dataset.gesture = gesture || 'idle';
    appRoot.classList.remove('is-petted');
    if (gesture === 'pet') {
      // Restart the squash animation even on rapid repeated pets.
      void appRoot.offsetWidth;
      appRoot.classList.add('is-petted');
    }
    expressionTimer = window.setTimeout(() => {
      if (appRoot.dataset.gesture === gesture) appRoot.dataset.gesture = 'idle';
      appRoot.classList.remove('is-petted');
    }, duration);
  }

  function spawnParticles(type = 'motes', count = 6) {
    const symbols = PARTICLES[type] || PARTICLES.motes;
    const rect = host.getBoundingClientRect();
    if (!rect.width) return;
    const total = Math.min(18, Math.max(2, count));
    for (let i = 0; i < total; i += 1) {
      const particle = document.createElement('span');
      particle.className = `fx-particle fx-${type}`;
      particle.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      particle.style.left = `${Math.random() * 100}%`;
      particle.style.bottom = `${8 + Math.random() * 42}%`;
      particle.style.setProperty('--drift', `${-28 + Math.random() * 56}px`);
      particle.style.setProperty('--delay', `${Math.random() * 0.4}s`);
      particle.style.setProperty('--size', `${10 + Math.random() * 12}px`);
      particle.style.setProperty('--duration', `${1.6 + Math.random() * 1.6}s`);
      layer.appendChild(particle);
      particle.addEventListener('animationend', () => particle.remove(), { once: true });
      window.setTimeout(() => particle.remove(), 3800);
    }
  }

  function nudge() {
    appRoot.classList.remove('is-nudged');
    void appRoot.offsetWidth;
    appRoot.classList.add('is-nudged');
    window.setTimeout(() => appRoot.classList.remove('is-nudged'), 620);
  }

  setExpression(appRoot.dataset.expression || 'soft');

  return {
    svg,
    setExpression,
    setGaze,
    lookAt,
    lookCenter,
    setSprout,
    setSteam,
    setCrane,
    setDragging,
    playGesture,
    spawnParticles,
    nudge,
  };
}

export function sproutStageForProgress(progress) {
  if (progress >= 100) return 4;
  if (progress >= 72) return 3;
  if (progress >= 46) return 2;
  if (progress >= 22) return 1;
  return 0;
}
