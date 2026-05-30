function simulateMatch(homeTeam, awayTeam) {

  const events = []

  const totalGoals = Math.floor(Math.random() * 6)

  for (let i = 0; i < totalGoals; i++) {

    const minute = Math.floor(Math.random() * 90) + 1

    const isHome = Math.random() > 0.5

    events.push({
      minute,
      team: isHome ? "home" : "away",
      scorer: isHome ? homeTeam : awayTeam
    })

  }

  events.sort((a, b) => a.minute - b.minute)

  return {
    home: homeTeam,
    away: awayTeam,
    events
  }

}

export default simulateMatch