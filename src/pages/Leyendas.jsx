import React, { useEffect, useState } from 'react';
import {
    subscribeToPlayers,
    subscribeToTeams,
    subscribeToTOTM,
    subscribeToSettings
} from '../services/dataService';
import { Award, Trophy, ShieldAlert, Star, Users, Sparkles, X } from 'lucide-react';
import '../index.css';

const Leyendas = () => {
    const [legends, setLegends] = useState([]);
    const [teams, setTeams] = useState([]);
    const [totmData, setTotmData] = useState({ players: {} });
    const [settings, setSettings] = useState({});
    const [loading, setLoading] = useState(true);
    const [selectedPlayer, setSelectedPlayer] = useState(null);

    useEffect(() => {
        let playersLoaded = false;
        let teamsLoaded = false;

        const unsubscribePlayers = subscribeToPlayers((data) => {
            const legendPlayers = data
                .filter((p) => Boolean(p.leyenda))
                .sort((a, b) => {
                    const copasDiff = parseInt(b.copasGanadas || 0) - parseInt(a.copasGanadas || 0);
                    if (copasDiff !== 0) return copasDiff;
                    return parseInt(b.ovr || b.rating || 0) - parseInt(a.ovr || a.rating || 0);
                });
            setLegends(legendPlayers);
            playersLoaded = true;
            if (teamsLoaded) setLoading(false);
        });

        const unsubscribeTeams = subscribeToTeams((data) => {
            setTeams(data);
            teamsLoaded = true;
            if (playersLoaded) setLoading(false);
        });

        const unsubscribeTOTM = subscribeToTOTM((data) => {
            setTotmData(data || { players: {} });
        });

        const unsubscribeSettings = subscribeToSettings((data) => {
            setSettings(data || {});
        });

        return () => {
            if (unsubscribePlayers) unsubscribePlayers();
            if (unsubscribeTeams) unsubscribeTeams();
            if (unsubscribeTOTM) unsubscribeTOTM();
            if (unsubscribeSettings) unsubscribeSettings();
        };
    }, []);

    const getTeam = (idOrRef) => {
        if (!idOrRef) return null;
        const ref = String(idOrRef).toLowerCase().trim();
        let found = teams.find((t) => {
            const tid = String(t.id || '').toLowerCase().trim();
            const tname = String(t.name || t.nombre || '').toLowerCase().trim();
            return tid === ref || tname === ref || ref.includes(tid) || tid.includes(ref);
        });
        if (found) return found;

        const isFantasmas = ref.includes('fantasma') || ref.includes('1m2n9q');
        const isColoquios = ref.includes('coloquio') || ref.includes('71x3ry');

        if (isFantasmas) {
            return teams.find((t) => (t.name || t.nombre || '').toLowerCase().includes('fantasma')) || { name: 'Fantasmas FC' };
        }
        if (isColoquios) {
            return teams.find((t) => (t.name || t.nombre || '').toLowerCase().includes('coloquio')) || { name: 'Coloquios FC' };
        }
        return null;
    };

    const buildIndividualCareerSummary = (player) => {
        const playerName = player.nombre || player.name || 'Jugador';
        const playerPosition = player.posicion || player.position || 'Jugador';
        const isGoalkeeper = playerPosition.toLowerCase().includes('portero') || playerPosition.toUpperCase() === 'POR';
        const ovr = parseInt(player.ovr || player.rating || 0);
        const matches = parseInt(player.partidos || player.totalPartidos || player.matches || 0);
        const goals = parseInt(player.goles || player.totalGoles || player.goals || 0);
        const assists = parseInt(player.asistencias || player.totalAsistencias || player.assists || 0);
        const goalsConceded = parseInt(player.golesEncajados || 0);
        const yellowCards = parseInt(player.amarillas || player.tarjasAmarillas || player.yellowCards || 0);
        const copas = parseInt(player.copasGanadas || 0);
        const mvpRaw = parseInt(player.mvp || 0);

        const inCurrentTOTM = Object.values(totmData?.players || {}).some(
            (id) => String(id) === String(player.id)
        );
        const motmCount = parseInt(player.motmVeces ?? player.motm ?? (inCurrentTOTM ? 1 : 0)) || 0;
        const belongedToMOTM = inCurrentTOTM || motmCount > 0;

        const isGlobalMVPWinner = Boolean(
            settings?.winner?.id && String(settings.winner.id) === String(player.id)
        );
        const selectedAsMVP = Boolean(player.esMvpTorneo || isGlobalMVPWinner || mvpRaw > 0);
        const mvpDisplayCount = Math.max(mvpRaw, isGlobalMVPWinner || player.esMvpTorneo ? 1 : 0);

        // Last team played
        const registeredTeam = getTeam(player.equipo || player.teamId);
        const registeredTeamName = registeredTeam
            ? (registeredTeam.name || registeredTeam.nombre || registeredTeam.id)
            : (player.equipo || null);
        const lastTeamName = registeredTeamName || (
            Array.isArray(player.equiposHistorial) && player.equiposHistorial.length > 0
                ? player.equiposHistorial[player.equiposHistorial.length - 1]
                : null
        );

        const lossesOrTitleless = Math.max(0, matches - copas);
        const winRate = matches > 0 ? Math.round((copas / matches) * 100) : 0;

        // Strongest FIFA stat
        const attrLabels = {
            pac: 'Ritmo',
            sho: 'Tiro',
            pas: 'Pase',
            dri: 'Regate',
            def: 'Defensa',
            phy: 'Físico'
        };
        const pStats = player.stats || {};
        let bestAttr = null;
        Object.entries(attrLabels).forEach(([k, label]) => {
            const val = parseInt(pStats[k] || 0);
            if (val > 0 && (!bestAttr || val > bestAttr.value)) {
                bestAttr = { label, value: val };
            }
        });

        // Individual narrative review
        let reviewText = player.resenaLeyenda;
        if (!reviewText) {
            const parts = [];
            parts.push(
                `${playerName} cerró su ciclo en la TH Cup como ${playerPosition} (Media ${ovr || '-'}) tras disputar ${matches} ${matches === 1 ? 'partido' : 'partidos'}.`
            );

            if (isGoalkeeper) {
                const ratio = matches > 0 ? (goalsConceded / matches).toFixed(2) : '0.00';
                parts.push(
                    `Bajo los tres palos recibió ${goalsConceded} goles (promedio de ${ratio} por encuentro).`
                );
            } else if (goals > 0 || assists > 0) {
                parts.push(
                    `Aportó ${goals} ${goals === 1 ? 'gol' : 'goles'} y ${assists} ${assists === 1 ? 'asistencia' : 'asistencias'} directamente al marcador${bestAttr ? `, destacando especialmente por su ${bestAttr.label.toLowerCase()} (${bestAttr.value})` : ''}.`
                );
            } else {
                parts.push(
                    `Su paso por el campo dejó trabajo táctico sin registro de goles ni asistencias${bestAttr ? `, con su mayor fortaleza en ${bestAttr.label.toLowerCase()} (${bestAttr.value})` : ''}.`
                );
            }

            if (copas > 0) {
                parts.push(
                    `En su palmarés levantó ${copas} ${copas === 1 ? 'copa' : 'copas'} (${winRate}% de efectividad), aunque también conoció ${lossesOrTitleless === 1 ? '1 derrota sin título' : `${lossesOrTitleless} encuentros sin lograr el trofeo`}.`
                );
            } else {
                parts.push(
                    `Pese a su entrega en ${matches} presentaciones, se retiró sin poder alzar un trofeo de campeón.`
                );
            }

            const awardsSummary = [];
            if (belongedToMOTM) {
                awardsSummary.push(
                    motmCount > 1
                        ? `formó parte del MOTM/TOTM en ${motmCount} ocasiones`
                        : 'perteneció al Equipo del Torneo (MOTM/TOTM)'
                );
            } else {
                awardsSummary.push('no integró el MOTM/TOTM');
            }

            if (selectedAsMVP) {
                awardsSummary.push(
                    mvpDisplayCount > 1
                        ? `fue elegido MVP (${mvpDisplayCount} veces)`
                        : 'fue seleccionado como MVP'
                );
            } else {
                awardsSummary.push('no obtuvo el galardón de MVP');
            }

            parts.push(`En reconocimientos individuales, ${awardsSummary.join(' y ')}.`);
            reviewText = parts.join(' ');
        }

        // Individual achievements (Logros)
        let logros = Array.isArray(player.logrosLeyenda) && player.logrosLeyenda.length > 0
            ? player.logrosLeyenda
            : [];

        if (logros.length === 0) {
            if (copas > 0) {
                logros.push(`Conquistó ${copas} ${copas === 1 ? 'Copa TH' : 'Copas TH'} (${winRate}% de efectividad en títulos).`);
            }
            if (belongedToMOTM) {
                logros.push(
                    motmCount > 1
                        ? `Incluido ${motmCount} veces en el Equipo del Torneo (MOTM/TOTM).`
                        : 'Seleccionado dentro del Equipo del Torneo (MOTM/TOTM).'
                );
            }
            if (selectedAsMVP) {
                logros.push(
                    mvpDisplayCount > 1
                        ? `Galardonado como MVP en ${mvpDisplayCount} ocasiones.`
                        : 'Reconocido como MVP del torneo.'
                );
            }
            if (!isGoalkeeper && goals > 0) {
                const gPerMatch = matches > 0 ? (goals / matches).toFixed(2) : goals;
                logros.push(`Marcó ${goals} ${goals === 1 ? 'gol' : 'goles'} (${gPerMatch} por partido).`);
            }
            if (!isGoalkeeper && assists > 0) {
                logros.push(`Repartió ${assists} ${assists === 1 ? 'asistencia' : 'asistencias'} para sus compañeros.`);
            }
            if (isGoalkeeper && matches > 0) {
                logros.push(`Defendió el arco en ${matches} partidos (ratio de ${(goalsConceded / matches).toFixed(2)} GC/P).`);
            }
            if (player.isCaptain) {
                logros.push('Asumió el rol de capitán dentro del terreno de juego.');
            }
            if (ovr >= 80) {
                logros.push(`Alcanzó una valoración élite de ${ovr} de media.`);
            }
            if (logros.length === 0) {
                logros.push(`Completó ${matches} ${matches === 1 ? 'partido oficial' : 'partidos oficiales'} defendiendo el torneo.`);
            }
        }

        // Individual setbacks/failures (Fracasos)
        let fracasos = Array.isArray(player.fracasosLeyenda) && player.fracasosLeyenda.length > 0
            ? player.fracasosLeyenda
            : [];

        if (fracasos.length === 0) {
            if (copas === 0 && matches > 0) {
                fracasos.push(`Se retiró sin títulos tras disputar ${matches} ${matches === 1 ? 'partido' : 'partidos'}.`);
            } else if (lossesOrTitleless > 0) {
                fracasos.push(`${lossesOrTitleless} ${lossesOrTitleless === 1 ? 'partido perdido / edición sin levantar la copa' : 'partidos perdidos o ediciones sin levantar la copa'}.`);
            }
            if (!selectedAsMVP) {
                fracasos.push('No fue seleccionado como MVP durante su carrera (0 premios MVP).');
            }
            if (!belongedToMOTM) {
                fracasos.push('No llegó a formar parte del Equipo del Torneo (MOTM/TOTM).');
            }
            if (!isGoalkeeper && matches > 0 && goals === 0 && assists === 0) {
                fracasos.push(`Cerró su trayectoria sin goles ni asistencias en ${matches} apariciones.`);
            } else if (!isGoalkeeper && matches >= 3 && goals === 0) {
                fracasos.push(`Sequía goleadora: 0 goles anotados en ${matches} partidos.`);
            }
            if (yellowCards > 0) {
                fracasos.push(`Acumuló ${yellowCards} ${yellowCards === 1 ? 'tarjeta amarilla' : 'tarjetas amarillas'} en disciplina.`);
            }
            if (fracasos.length === 0) {
                fracasos.push('Ningún tropiezo destacado registrado en su ficha.');
            }
        }

        return {
            playerName,
            playerPosition,
            isGoalkeeper,
            ovr,
            matches,
            goals,
            assists,
            goalsConceded,
            yellowCards,
            copas,
            belongedToMOTM,
            motmCount,
            selectedAsMVP,
            mvpDisplayCount,
            lastTeamName,
            reviewText,
            logros,
            fracasos
        };
    };

    if (loading) {
        return (
            <div className="container page-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <div className="section-title">Cargando leyendas...</div>
            </div>
        );
    }

    return (
        <div className="container page-container">
            <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                <h1 className="section-title animate-fade-in" style={{ marginBottom: '0.5rem' }}>
                    Leyendas
                </h1>
                <p style={{ color: '#a0a0a0', margin: 0, fontSize: '1rem' }}>
                    Jugadores históricos retirados del torneo · Pulsa una carta para ver su carrera completa
                </p>
            </div>

            {legends.length === 0 ? (
                <div className="glass-card" style={{ textAlign: 'center', padding: '4rem 2rem', color: '#777' }}>
                    <Award size={48} color="#d4af37" style={{ marginBottom: '1rem', opacity: 0.7 }} />
                    <p style={{ margin: 0, fontSize: '1.1rem' }}>
                        Aún no hay jugadores registrados en el Salón de Leyendas.
                    </p>
                </div>
            ) : (
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
                        gap: '2rem',
                        marginTop: '2rem'
                    }}
                >
                    {legends.map((player, index) => {
                        const teamId = player.equipo || player.teamId;
                        const team = getTeam(teamId);

                        const playerImage = player.imagenJugador || player.imagen || player.image || player.foto;
                        const teamLogo = player.escudoEquipo || team?.logo;
                        const playerName = player.nombre || player.name || 'Desconocido';
                        const playerPosition = player.posicion || player.position || 'Jugador';
                        const rating = player.ovr || player.rating || '-';

                        const matches = player.partidos || player.totalPartidos || player.matches || 0;
                        const goals = player.goles || player.totalGoles || player.goals || 0;
                        const assists = player.asistencias || player.totalAsistencias || player.assists || 0;
                        const mvp = player.mvp || 0;
                        const goalsConceded = player.golesEncajados || 0;
                        const copasCount = parseInt(player.copasGanadas || 0);
                        const isGoalkeeper = playerPosition.toLowerCase().includes('portero') || playerPosition.toUpperCase() === 'POR';

                        return (
                            <div
                                key={player.id || index}
                                className="animate-fade-up"
                                onClick={() => setSelectedPlayer(player)}
                                style={{
                                    animationDelay: `${index * 0.08}s`,
                                    borderRadius: '16px',
                                    overflow: 'hidden',
                                    position: 'relative',
                                    boxShadow: '0 10px 30px rgba(212, 175, 55, 0.12)',
                                    border: '1px solid rgba(251, 189, 8, 0.35)',
                                    minHeight: '300px',
                                    display: 'flex',
                                    cursor: 'pointer',
                                    flexDirection: 'column',
                                    background: 'linear-gradient(145deg, #16130b 0%, #0d0d0d 100%)',
                                    color: '#fff',
                                    transition: 'transform 0.2s, border-color 0.2s'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-5px)';
                                    e.currentTarget.style.borderColor = '#ffd700';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.borderColor = 'rgba(251, 189, 8, 0.35)';
                                }}
                            >
                                <div className="player-card-pattern" style={{ position: 'absolute', inset: 0, opacity: 0.45 }} />

                                <div style={{ height: '4px', background: 'linear-gradient(90deg, #b8860b, #ffd700, #b8860b)', position: 'relative', zIndex: 2 }} />

                                <div style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', zIndex: 2 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                                        <div>
                                            <span style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                fontSize: '0.68rem',
                                                fontWeight: 'bold',
                                                letterSpacing: '1px',
                                                textTransform: 'uppercase',
                                                color: '#ffd700',
                                                background: 'rgba(255, 215, 0, 0.12)',
                                                border: '1px solid rgba(255, 215, 0, 0.35)',
                                                padding: '2px 8px',
                                                borderRadius: '999px',
                                                marginBottom: '0.5rem'
                                            }}>
                                                <Award size={12} /> Leyenda
                                            </span>
                                            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', lineHeight: '1', margin: '0 0 0.4rem 0', color: '#fff' }}>
                                                {playerName}
                                            </h3>
                                            <p style={{ color: '#c4b58b', margin: 0, textTransform: 'uppercase', fontSize: '0.9rem', fontWeight: 'bold' }}>
                                                {playerPosition}
                                                {copasCount > 0 && ` · ${'🏆'.repeat(copasCount)}`}
                                            </p>
                                        </div>

                                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                            {teamLogo && (
                                                <img src={teamLogo} alt="Team" style={{ width: '40px', height: '40px', objectFit: 'contain' }} />
                                            )}
                                            <div style={{
                                                background: 'linear-gradient(135deg, #ffd700, #f59e0b)',
                                                color: '#000',
                                                borderRadius: '8px',
                                                padding: '0.5rem 0.8rem',
                                                textAlign: 'center',
                                                boxShadow: '0 4px 15px rgba(251, 189, 8, 0.35)'
                                            }}>
                                                <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 'bold', marginBottom: '2px' }}>Media</div>
                                                <div style={{ fontSize: '1.5rem', fontFamily: 'var(--font-heading)', lineHeight: '1' }}>{rating}</div>
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ flex: 1, position: 'relative', minHeight: '150px' }}>
                                        {playerImage && (
                                            <img
                                                src={playerImage}
                                                alt={playerName}
                                                style={{
                                                    position: 'absolute',
                                                    left: '-20px',
                                                    bottom: '-20px',
                                                    height: '110%',
                                                    width: 'auto',
                                                    objectFit: 'contain',
                                                    zIndex: 1,
                                                    filter: 'drop-shadow(5px 5px 15px rgba(0,0,0,0.6))'
                                                }}
                                                onError={(e) => { e.target.style.display = 'none'; }}
                                            />
                                        )}
                                    </div>

                                    <div style={{
                                        marginTop: 'auto',
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(4, 1fr)',
                                        gap: '0.25rem',
                                        zIndex: 2
                                    }}>
                                        <div className="stat-box" style={{ background: 'rgba(0,0,0,0.65)', borderColor: 'rgba(255,215,0,0.2)' }}>
                                            <div style={{ fontSize: '0.7rem', color: '#aaa', marginBottom: '4px' }}>Partidos</div>
                                            <div style={{ fontSize: '1.1rem', fontFamily: 'var(--font-heading)' }}>{matches}</div>
                                        </div>
                                        <div className="stat-box" style={{ background: 'rgba(0,0,0,0.65)', borderColor: 'rgba(255,215,0,0.2)' }}>
                                            <div style={{ fontSize: '0.7rem', color: '#aaa', marginBottom: '4px' }}>{isGoalkeeper ? 'Goles Enc.' : 'Goles'}</div>
                                            <div style={{ fontSize: '1.1rem', fontFamily: 'var(--font-heading)' }}>{isGoalkeeper ? goalsConceded : goals}</div>
                                        </div>
                                        <div className="stat-box" style={{ background: 'rgba(0,0,0,0.65)', borderColor: 'rgba(255,215,0,0.2)' }}>
                                            <div style={{ fontSize: '0.7rem', color: '#aaa', marginBottom: '4px' }}>{isGoalkeeper ? 'Ratio' : 'Asist.'}</div>
                                            <div style={{ fontSize: '1.1rem', fontFamily: 'var(--font-heading)' }}>
                                                {isGoalkeeper
                                                    ? (matches > 0 ? (goalsConceded / matches).toFixed(2) : '0.00')
                                                    : assists}
                                            </div>
                                        </div>
                                        <div className="stat-box" style={{ background: 'rgba(0,0,0,0.65)', borderColor: 'rgba(255,215,0,0.2)' }}>
                                            <div style={{ fontSize: '0.7rem', color: '#aaa', marginBottom: '4px' }}>MVP</div>
                                            <div style={{ fontSize: '1.1rem', fontFamily: 'var(--font-heading)' }}>{mvp}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {selectedPlayer && (() => {
                const summary = buildIndividualCareerSummary(selectedPlayer);
                const playerPhoto = selectedPlayer.imagenJugador || selectedPlayer.imagen || selectedPlayer.image || selectedPlayer.foto;

                return (
                    <div
                        style={{
                            position: 'fixed',
                            inset: 0,
                            zIndex: 1000,
                            background: 'rgba(0,0,0,0.85)',
                            backdropFilter: 'blur(6px)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '1rem'
                        }}
                        onClick={() => setSelectedPlayer(null)}
                    >
                        <div
                            style={{
                                background: '#12100a',
                                color: '#fff',
                                border: '1px solid rgba(255, 215, 0, 0.45)',
                                borderRadius: '24px',
                                width: '100%',
                                maxWidth: '680px',
                                maxHeight: '90vh',
                                overflowY: 'auto',
                                animation: 'scaleIn 0.3s ease',
                                position: 'relative',
                                boxShadow: '0 25px 70px rgba(0, 0, 0, 0.8)'
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="player-card-pattern" style={{ position: 'absolute', inset: 0, opacity: 0.35, pointerEvents: 'none' }} />

                            {/* Header */}
                            <div style={{
                                padding: '1.75rem 2rem',
                                background: 'linear-gradient(to right, #080808, #241d0b)',
                                display: 'flex',
                                gap: '1.25rem',
                                alignItems: 'center',
                                position: 'relative',
                                zIndex: 2,
                                borderBottom: '1px solid rgba(255, 215, 0, 0.2)'
                            }}>
                                <div style={{ width: '78px', height: '78px', borderRadius: '50%', overflow: 'hidden', border: '2px solid gold', background: '#111', flexShrink: 0 }}>
                                    {playerPhoto && (
                                        <img
                                            src={playerPhoto}
                                            alt={summary.playerName}
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                    )}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div style={{ color: '#ffd700', fontSize: '0.72rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                        <Award size={13} /> Resumen de Carrera · Leyenda
                                    </div>
                                    <h2 style={{ fontFamily: 'var(--font-heading)', margin: '0.2rem 0 0 0', fontSize: '2.2rem', lineHeight: 1 }}>
                                        {summary.playerName}
                                    </h2>
                                    <p style={{ color: '#c4b58b', margin: '0.25rem 0 0 0', fontWeight: 'bold', fontSize: '0.9rem' }}>
                                        {summary.playerPosition} {summary.copas > 0 ? `· ${'🏆'.repeat(summary.copas)}` : ''}
                                    </p>
                                </div>
                                <div style={{ textAlign: 'center', marginRight: '1.5rem' }}>
                                    <div style={{ fontSize: '2.1rem', fontWeight: 'bold', color: 'gold', fontFamily: 'var(--font-heading)', lineHeight: 1 }}>
                                        {summary.ovr || '-'}
                                    </div>
                                    <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: '#aaa' }}>Media</div>
                                </div>
                                <button
                                    onClick={() => setSelectedPlayer(null)}
                                    style={{
                                        position: 'absolute',
                                        top: '1rem',
                                        right: '1rem',
                                        background: 'rgba(255,255,255,0.08)',
                                        border: '1px solid rgba(255,255,255,0.15)',
                                        color: '#fff',
                                        borderRadius: '50%',
                                        width: '34px',
                                        height: '34px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer'
                                    }}
                                    aria-label="Cerrar"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div style={{ padding: '1.75rem 2rem', position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                {/* MOTM & MVP Highlights */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
                                    <div style={{
                                        padding: '0.9rem 1rem',
                                        borderRadius: '12px',
                                        background: summary.belongedToMOTM ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                                        border: `1px solid ${summary.belongedToMOTM ? 'rgba(16, 185, 129, 0.45)' : 'rgba(255, 255, 255, 0.08)'}`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem'
                                    }}>
                                        <Sparkles size={22} color={summary.belongedToMOTM ? '#10b981' : '#666'} />
                                        <div>
                                            <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: '#aaa', fontWeight: 'bold' }}>
                                                Equipo del Torneo (MOTM)
                                            </div>
                                            <div style={{ fontSize: '0.95rem', fontWeight: 'bold', color: summary.belongedToMOTM ? '#10b981' : '#888' }}>
                                                {summary.belongedToMOTM
                                                    ? `Incluido (${summary.motmCount || 1} ${summary.motmCount === 1 ? 'vez' : 'veces'})`
                                                    : 'Sin presencia en MOTM'}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{
                                        padding: '0.9rem 1rem',
                                        borderRadius: '12px',
                                        background: summary.selectedAsMVP ? 'rgba(255, 215, 0, 0.14)' : 'rgba(255, 255, 255, 0.03)',
                                        border: `1px solid ${summary.selectedAsMVP ? 'rgba(255, 215, 0, 0.5)' : 'rgba(255, 255, 255, 0.08)'}`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem'
                                    }}>
                                        <Star size={22} color={summary.selectedAsMVP ? '#ffd700' : '#666'} fill={summary.selectedAsMVP ? '#ffd700' : 'none'} />
                                        <div>
                                            <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: '#aaa', fontWeight: 'bold' }}>
                                                Selección MVP
                                            </div>
                                            <div style={{ fontSize: '0.95rem', fontWeight: 'bold', color: summary.selectedAsMVP ? '#ffd700' : '#888' }}>
                                                {summary.selectedAsMVP
                                                    ? `Seleccionado MVP (${summary.mvpDisplayCount})`
                                                    : 'No seleccionado como MVP'}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Individual Career Review */}
                                <div style={{
                                    padding: '1.1rem 1.25rem',
                                    borderRadius: '12px',
                                    background: 'rgba(255, 215, 0, 0.05)',
                                    border: '1px solid rgba(255, 215, 0, 0.2)'
                                }}>
                                    <h3 style={{ fontSize: '1.1rem', color: '#ffd700', marginBottom: '0.5rem', letterSpacing: '0.8px' }}>
                                        Reseña de Carrera
                                    </h3>
                                    <p style={{ margin: 0, color: '#e6e0cf', lineHeight: 1.6, fontSize: '0.95rem' }}>
                                        {summary.reviewText}
                                    </p>
                                </div>

                                {/* Last Team Played */}
                                {summary.lastTeamName && (
                                    <div style={{
                                        padding: '0.9rem 1.15rem',
                                        borderRadius: '12px',
                                        background: 'rgba(255,255,255,0.03)',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        gap: '0.5rem',
                                        fontSize: '0.95rem'
                                    }}>
                                        <Users size={17} color="#ffd700" />
                                        <span style={{ color: '#aaa' }}>Último equipo en el que jugó:</span>
                                        <strong style={{ color: '#ffd700' }}>{summary.lastTeamName}</strong>
                                    </div>
                                )}

                                {/* Logros & Fracasos */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
                                    <div style={{
                                        padding: '1rem 1.15rem',
                                        borderRadius: '12px',
                                        background: 'rgba(16, 185, 129, 0.06)',
                                        border: '1px solid rgba(16, 185, 129, 0.25)'
                                    }}>
                                        <h3 style={{ fontSize: '1.05rem', color: '#10b981', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                            <Trophy size={16} /> Logros
                                        </h3>
                                        <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', color: '#d1fae5', fontSize: '0.88rem', lineHeight: 1.45 }}>
                                            {summary.logros.map((logro, i) => (
                                                <li key={i}>{logro}</li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div style={{
                                        padding: '1rem 1.15rem',
                                        borderRadius: '12px',
                                        background: 'rgba(239, 68, 68, 0.06)',
                                        border: '1px solid rgba(239, 68, 68, 0.25)'
                                    }}>
                                        <h3 style={{ fontSize: '1.05rem', color: '#f87171', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                            <ShieldAlert size={16} /> Fracasos
                                        </h3>
                                        <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', color: '#fee2e2', fontSize: '0.88rem', lineHeight: 1.45 }}>
                                            {summary.fracasos.map((fracaso, i) => (
                                                <li key={i}>{fracaso}</li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>

                                {/* Attributes */}
                                <div>
                                    <h3 style={{ borderBottom: '1px solid rgba(255,215,0,0.2)', paddingBottom: '0.45rem', marginBottom: '1rem', fontSize: '1.05rem' }}>
                                        Atributos de Carta
                                    </h3>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
                                        {['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'].map((attr) => (
                                            <div key={attr} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.04)', padding: '0.65rem 0.9rem', borderRadius: '8px' }}>
                                                <span style={{ color: '#aaa', fontWeight: 'bold', fontSize: '0.85rem' }}>{attr}</span>
                                                <span style={{ fontFamily: 'var(--font-heading)', fontSize: '1.15rem' }}>{(selectedPlayer.stats || {})[attr.toLowerCase()] || '-'}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div style={{ padding: '1rem 2rem', borderTop: '1px solid rgba(255,215,0,0.2)', textAlign: 'right', position: 'relative', zIndex: 2 }}>
                                <button
                                    onClick={() => setSelectedPlayer(null)}
                                    style={{
                                        background: 'transparent',
                                        border: '1px solid rgba(255,215,0,0.5)',
                                        color: '#ffd700',
                                        padding: '0.5rem 1.5rem',
                                        borderRadius: '8px',
                                        cursor: 'pointer',
                                        fontWeight: 'bold'
                                    }}
                                >
                                    Cerrar
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};

export default Leyendas;
