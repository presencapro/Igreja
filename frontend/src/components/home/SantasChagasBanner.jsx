// src/components/home/SantasChagasBanner.jsx
import { useState } from "react";
import styles from "./SantasChagasBanner.module.css";

const scheduleData = [
  {
    dayId: "19",
    dayLabel: "19/11 • Quinta-Feira",
    dateNum: "19",
    month: "NOV",
    weekDay: "Quinta",
    badge: "1º Dia do Tríduo",
    events: [
      {
        time: "18h30",
        type: "cerimonia",
        icon: "🏳️",
        title: "Hasteamento da Bandeira",
        desc: "Abertura solene das festividades na Igreja Matriz",
      },
      {
        time: "19h00",
        type: "oracao",
        icon: "🙏",
        title: "Oração do Tríduo",
        desc: "Momento de devoção e súplica a Jesus das Santas Chagas",
      },
      {
        time: "19h30",
        type: "missa",
        icon: "🍷",
        title: "Santa Missa",
        desc: "Celebração Eucarística do 1º dia do Tríduo",
      },
      {
        time: "Após a Missa",
        type: "social",
        icon: "🎶",
        special: true,
        title: "Funcionamento de barraquinhas e show com Guilherme Alves",
        desc: "Confraternização com comidas típicas e música ao vivo",
      },
    ],
  },
  {
    dayId: "20",
    dayLabel: "20/11 • Sexta-Feira",
    dateNum: "20",
    month: "NOV",
    weekDay: "Sexta",
    badge: "2º Dia do Tríduo",
    events: [
      {
        time: "19h00",
        type: "oracao",
        icon: "🙏",
        title: "Oração do Tríduo",
        desc: "Oração comunitária do 2º dia do Tríduo",
      },
      {
        time: "19h30",
        type: "missa",
        icon: "🍷",
        title: "Santa Missa",
        desc: "Celebração Eucarística na Igreja Matriz",
      },
      {
        time: "Após a Missa",
        type: "social",
        icon: "🍲",
        special: true,
        title: "Funcionamento de barraquinhas e Cumbucão Especial",
        desc: "Noite gastronômica e convivência fraterna com toda a comunidade",
      },
    ],
  },
  {
    dayId: "21",
    dayLabel: "21/11 • Sábado",
    dateNum: "21",
    month: "NOV",
    weekDay: "Sábado",
    badge: "3º Dia do Tríduo",
    events: [
      {
        time: "14h00",
        type: "desfile",
        icon: "👑",
        title: "Desfile das Princesinhas e Príncipes",
        desc: "Momento especial com as crianças e famílias da comunidade",
      },
      {
        time: "19h00",
        type: "oracao",
        icon: "🙏",
        title: "Oração do Tríduo",
        desc: "Encerramento oracional do Tríduo preparatório",
      },
      {
        time: "19h30",
        type: "missa",
        icon: "🕯️",
        title: "Santa Missa com procissão luminosa",
        desc: "Celebração solene seguida de procissão luminosa",
      },
      {
        time: "Após a Missa",
        type: "social",
        icon: "🎸",
        special: true,
        title: "Funcionamento de barraquinhas e show com Willian & Davi",
        desc: "Show ao vivo e barraquinhas com comidas típicas",
      },
    ],
  },
  {
    dayId: "22",
    dayLabel: "22/11 • Domingo",
    dateNum: "22",
    month: "NOV",
    weekDay: "Domingo",
    badge: "Dia Festivo",
    highlight: true,
    events: [
      {
        time: "07h30",
        type: "missa",
        icon: "🍷",
        title: "Santa Missa",
        desc: "Celebração Eucarística dominical na Igreja Matriz",
      },
      {
        time: "11h00",
        type: "social",
        icon: "🍽️",
        special: true,
        title: "Almoço Festivo c/ Banda Zapy",
        desc: "Delicioso almoço comunitário animado por show ao vivo da Banda Zapy",
      },
      {
        time: "15h00",
        type: "social",
        icon: "🎉",
        special: true,
        title: "Tradicional Leilão",
        desc: "Momento de confraternização e partilha em prol da comunidade",
      },
    ],
  },
];

const musicalAttractions = [
  {
    dayTag: "QUINTA • 19/11",
    artist: "Guilherme Alves",
    detail: "Após a Santa Missa",
    icon: "🎤",
  },
  {
    dayTag: "SÁBADO • 21/11",
    artist: "Willian & Davi",
    detail: "Após a Santa Missa",
    icon: "🎸",
  },
  {
    dayTag: "DOMINGO • 22/11 • 11H",
    artist: "Banda Zapy",
    detail: "Durante o Almoço Festivo",
    icon: "🎶",
  },
];

export default function SantasChagasBanner() {
  const [selectedDay, setSelectedDay] = useState("all");

  // Período de exibição do evento (Novembro 2026 - até dia 22)
  const now = new Date();
  const isEventPeriod =
    now.getFullYear() === 2026 && now.getMonth() === 10 && now.getDate() <= 23;
  const shouldRender = isEventPeriod || process.env.NODE_ENV !== "production";
  if (!shouldRender) return null;

  const daysToDisplay =
    selectedDay === "all"
      ? scheduleData
      : scheduleData.filter((d) => d.dayId === selectedDay);

  return (
    <section className={styles.bannerContainer} id="santas-chagas-triduo">
      <div className={styles.contentWrapper}>
        {/* Top Badge */}
        <div className={styles.badge}>
          <span>✝️</span>
          <span>PROGRAMAÇÃO OFICIAL DA PARÓQUIA</span>
        </div>

        {/* Header Group */}
        <div className={styles.headerGroup}>
          <span className={styles.communityTag}>
            Paróquia Nossa Senhora do Carmo • Diocese de Sete Lagoas
          </span>

          <p className={styles.triduoLabel}>Tríduo Solene em Honra a</p>

          <h2 className={styles.mainTitleBig}>Jesus das Santas Chagas</h2>

          {/* Golden Filigree SVG Divider */}
          <div className={styles.goldFlourish}>
            <svg
              viewBox="0 0 200 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className={styles.flourishSvg}
              aria-hidden="true"
            >
              <path
                d="M100 3C88 3 78 12 60 12C45 12 30 5 10 12M100 3C112 3 122 12 140 12C155 12 170 5 190 12"
                stroke="#e5c158"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="100" cy="12" r="3.5" fill="#e5c158" />
              <circle cx="86" cy="12" r="2" fill="#e5c158" />
              <circle cx="114" cy="12" r="2" fill="#e5c158" />
            </svg>
          </div>

          {/* Capsule Date & Location Badge */}
          <div className={styles.dateBadgeCapsule}>
            <div className={styles.capsuleInner}>
              <span>📅 19 A 22 DE NOVEMBRO DE 2026</span>
              <span className={styles.capsuleSep}>|</span>
              <span>📍 LOCAL: IGREJA MATRIZ</span>
            </div>
          </div>

          {/* Theme Card */}
          <div className={styles.themeCard}>
            <p className={styles.themeText}>
              “Por Suas Santas Chagas fomos curados e libertos”
            </p>
            <span className={styles.themeSub}>
              Traga sua família e participe deste momento de fé, devoção e fraternidade!
            </span>
          </div>
        </div>

        {/* Schedule & Highlights Section */}
        <div className={styles.scheduleWrapper}>
          <div className={styles.scheduleColumn}>
            {/* Section Header */}
            <div className={styles.sectionDividerHeader}>
              <span className={styles.dividerLine} />
              <span className={styles.sectionHeaderTitle}>PROGRAMAÇÃO OFICIAL</span>
              <span className={styles.dividerLine} />
            </div>

            {/* Filter Tabs */}
            <div className={styles.tabsNav} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={selectedDay === "all"}
                className={`${styles.tabBtn} ${
                  selectedDay === "all" ? styles.activeTabBtn : ""
                }`}
                onClick={() => setSelectedDay("all")}
              >
                <span>Programação Completa</span>
              </button>
              {scheduleData.map((d) => (
                <button
                  key={d.dayId}
                  type="button"
                  role="tab"
                  aria-selected={selectedDay === d.dayId}
                  className={`${styles.tabBtn} ${
                    selectedDay === d.dayId ? styles.activeTabBtn : ""
                  }`}
                  onClick={() => setSelectedDay(d.dayId)}
                >
                  <span className={styles.tabDateBadge}>{d.dateNum}/11</span>
                  <span className={styles.tabWeekName}>{d.weekDay}</span>
                </button>
              ))}
            </div>

            {/* Schedule Cards */}
            <div className={styles.daysList}>
              {daysToDisplay.map((dayItem) => (
                <div
                  key={dayItem.dayId}
                  className={`${styles.dayCard} ${
                    dayItem.highlight ? styles.padroeiroCard : ""
                  }`}
                >
                  <div className={styles.dayCardHeader}>
                    <div className={styles.dayTitleGroup}>
                      <span className={styles.dayIconCalendar}>📅</span>
                      <h3 className={styles.dayTitleText}>{dayItem.dayLabel}</h3>
                    </div>
                    <span className={styles.dayStatusBadge}>{dayItem.badge}</span>
                  </div>

                  <div className={styles.eventsStack}>
                    {dayItem.events.map((evt, idx) => (
                      <div
                        key={idx}
                        className={`${styles.eventItem} ${
                          evt.special ? styles.specialEventItem : ""
                        }`}
                      >
                        <div className={styles.eventTimeCol}>
                          <span className={styles.eventEmoji}>{evt.icon}</span>
                          <span
                            className={
                              evt.special
                                ? styles.specialTimeBadge
                                : styles.standardTimeBadge
                            }
                          >
                            {evt.time}
                          </span>
                        </div>
                        <div className={styles.eventTextCol}>
                          <strong className={styles.eventTitle}>
                            {evt.title}
                          </strong>
                          {evt.desc && (
                            <p className={styles.eventDesc}>{evt.desc}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Musical Attractions Section */}
            <div className={styles.showsSection}>
              <div className={styles.showsHeader}>
                <span>✦ ATRAÇÕES MUSICAIS &amp; SHOWS AO VIVO ✦</span>
              </div>
              <div className={styles.showsGrid}>
                {musicalAttractions.map((item, idx) => (
                  <div key={idx} className={styles.showCard}>
                    <span className={styles.showDayPill}>{item.dayTag}</span>
                    <div className={styles.showIcon}>{item.icon}</div>
                    <strong className={styles.showArtist}>{item.artist}</strong>
                    <span className={styles.showDetail}>{item.detail}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Food Notice Banner */}
            <div className={styles.foodNoticeCard}>
              <span className={styles.foodNoticeIcon}>🍽️</span>
              <div className={styles.foodNoticeContent}>
                <p className={styles.foodNoticeTitle}>
                  TODOS OS DIAS: BARRACAS COM DELICIOSAS COMIDAS TÍPICAS! 🎉
                </p>
                <p className={styles.foodNoticeSub}>
                  Venha confraternizar com sua família e amigos na Igreja Matriz.
                </p>
              </div>
            </div>

            {/* Footer Signatures */}
            <div className={styles.clergySignature}>
              <div className={styles.clergyPillsRow}>
                <span className={styles.clergyPill}>
                  ADM. PAROQUIAL: PE. RAFAEL LUCAS
                </span>
                <span className={styles.clergyPill}>
                  VIGÁRIO: PE. ROBERTO VICENTE
                </span>
              </div>
              <div className={styles.quoteFooter}>
                “Por Suas Santas Chagas fomos curados e libertos”
              </div>
              <div className={styles.dioceseLine}>
                Paróquia Nossa Senhora do Carmo • Diocese de Sete Lagoas - MG
              </div>
            </div>

            {/* Actions: WhatsApp */}
            <div className={styles.actionsBar}>
              <a
                href="https://wa.me/553137141018?text=Ol%C3%A1!%20Gostaria%20de%20informa%C3%A7%C3%B5es%20sobre%20o%20Tr%C3%ADduo%20Solene%20em%20Honra%20a%20Jesus%20das%20Santas%20Chagas."
                target="_blank"
                rel="noreferrer"
                className={styles.whatsappBtn}
              >
                <span>📱 Fale com a Paróquia no WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

