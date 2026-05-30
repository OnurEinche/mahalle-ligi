import teams from "./teams"

function calculateStandings(matches, minute) {

  const updatedTeams = JSON.parse(JSON.stringify(teams))

  if (minute < 90) {
    return updatedTeams
  }

  matches.forEach(match => {

    const homeTeam = updatedTeams.find(
      team => team.name === match.home
    )

    const awayTeam = updatedTeams.find(
      team => team.name === match.away
    )

    const homeGoals = match.events.filter(
      event => event.team === "home"
    ).length

    const awayGoals = match.events.filter(
      event => event.team === "away"
    ).length

    homeTeam.played++
    awayTeam.played++

    homeTeam.goalsFor += homeGoals
    homeTeam.goalsAgainst += awayGoals

    awayTeam.goalsFor += awayGoals
    awayTeam.goalsAgainst += homeGoals

    if (homeGoals > awayGoals) {

      homeTeam.wins++
      homeTeam.points += 3

      awayTeam.losses++

    } else if (awayGoals > homeGoals) {

      awayTeam.wins++
      awayTeam.points += 3

      homeTeam.losses++

    } else {

      homeTeam.draws++
      awayTeam.draws++

      homeTeam.points += 1
      awayTeam.points += 1

    }

  })

  updatedTeams.sort((a, b) => b.points - a.points)

  return updatedTeams

}

export default calculateStandings
