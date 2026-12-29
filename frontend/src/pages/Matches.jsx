import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../components/Alert';
import MatchCard from '../components/MatchCard';
import { useAuth } from '../context/AuthContext';
import useAsync from '../hooks/useAsync';
import { getActiveLobbyRules, getMatches, getControllerMatches, getWalletProfile, joinMatch, validateTeamJoin, joinTeam, getMatchParticipants, getMatchPlayers, saveMatchRoomDetails, saveMatchTiming, saveMatchPrizePool, submitMatchResults, deleteControllerMatch } from '../services/tournamentService';
import { money, when } from '../utils/format';


const modeTabs = [
  ['ALL', 'All Matches'],
  ['CLASH_SQUAD', 'Clash Squad'],
  ['LONE_WOLF', 'Lone Wolf'],
  ['BATTLE_ROYALE', 'BR Full Map'],
];

const isMatchOpen = (match) =>
  Boolean(match?.registrationOpen)
  && (!match?.registerBefore || new Date(match.registerBefore).getTime() > Date.now())
  && Number(match?.seatsLeft || 0) > 0;

const resultPositions = [
  { key: 'firstUid', label: '1st' },
  { key: 'secondUid', label: '2nd' },
  { key: 'thirdUid', label: '3rd' },
  { key: 'fourthUid', label: '4th' },
  { key: 'fifthUid', label: '5th' },
];

const winnerOnlyPositions = [
  { key: 'firstUid', label: 'Winner' },
];

const resultEntryKey = (participant) => {
  const team = participant.teamName || 'Solo';
  return team === 'Solo' ? `solo:${participant.uid}` : `team:${team}`;
};

const getTeamSize = (variant) => {
  switch (variant) {
    case 'BR_DUO':
    case 'LONE_WOLF_2V2':
      return 2;
    case 'BR_SQUAD':
    case 'CS_SQUAD':
      return 4;
    default:
      return 1;
  }
};

const usesWinnerOnlyResult = (match) => match?.gameType === 'CLASH_SQUAD' || match?.gameType === 'LONE_WOLF';
const isBattleRoyale = (match) => match?.gameType === 'BATTLE_ROYALE';

const getWinnerOnlyPositions = (match) => {
  if (!match) return [];
  if (match.teamOnly) {
    return [{ key: 'firstUid', label: 'Winner Team' }];
  }
  const size = getTeamSize(match.variant);
  if (size === 2) {
    return [
      { key: 'firstUid', label: 'Winner 1' },
      { key: 'secondUid', label: 'Winner 2' }
    ];
  }
  if (size === 4) {
    return [
      { key: 'firstUid', label: 'Winner 1' },
      { key: 'secondUid', label: 'Winner 2' },
      { key: 'thirdUid', label: 'Winner 3' },
      { key: 'fourthUid', label: 'Winner 4' }
    ];
  }
  return [{ key: 'firstUid', label: 'Winner' }];
};

const toDateTimeLocal = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

function ControllerRoomDetails({ match }) {
  const hasRoomDetails = match.roomId && match.roomPassword;

  return (
    <div className="mt-4 rounded-3xl bg-bg/80 p-4 text-sm">
      {hasRoomDetails ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-card p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Room ID</p>
            <p className="mt-2 break-words font-black text-white">{match.roomId}</p>
          </div>
          <div className="rounded-xl bg-card p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Password</p>
            <p className="mt-2 break-words font-black text-white">{match.roomPassword}</p>
          </div>
        </div>
      ) : (
        <div>
          <p className="font-black text-white">Room details not sent</p>
          <p className="mt-2 text-secondary">Send room ID and password when the room is ready.</p>
        </div>
      )}
    </div>
  );
}

export default function Matches() {
  const auth = useAuth();
  const user = auth?.user;
  const [type, setType] = useState('ALL');
  const [openPage, setOpenPage] = useState(0);
  const [showAllMode, setShowAllMode] = useState(false);
  const [notice, setNotice] = useState('');
  const [joinNotice, setJoinNotice] = useState('');
  const [selectedJoinMatch, setSelectedJoinMatch] = useState(null);
  const [selectedDetailsMatch, setSelectedDetailsMatch] = useState(null);
  const [detailsTab, setDetailsTab] = useState('DETAILS');
  const [detailsPlayers, setDetailsPlayers] = useState([]);
  const [detailsPlayersLoading, setDetailsPlayersLoading] = useState(false);
  const [detailsPlayersError, setDetailsPlayersError] = useState('');
  const [selectedRoomMatch, setSelectedRoomMatch] = useState(null);
  const [selectedPrizeMatch, setSelectedPrizeMatch] = useState(null);
  const [selectedResultMatch, setSelectedResultMatch] = useState(null);
  const [selectedDeleteMatch, setSelectedDeleteMatch] = useState(null);
  const [selectedParticipantsMatch, setSelectedParticipantsMatch] = useState(null);
  const [joinMode, setJoinMode] = useState('');
  const [teamName, setTeamName] = useState('');
  const [playerUids, setPlayerUids] = useState([]);
  const [inviteNote, setInviteNote] = useState('');
  const [teamValidation, setTeamValidation] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [selectedPositions, setSelectedPositions] = useState({ firstUid: '', secondUid: '', thirdUid: '', fourthUid: '', fifthUid: '' });
  const [killsByUid, setKillsByUid] = useState({});
  const [brWinnerUids, setBrWinnerUids] = useState([]);
  const [prizeForm, setPrizeForm] = useState({ firstReward: 0, secondReward: 0, thirdReward: 0, fourthReward: 0, fifthReward: 0, perKillReward: 0 });
  const [prizeNotice, setPrizeNotice] = useState('');
  const [prizeSaving, setPrizeSaving] = useState(false);
  const [roomDetails, setRoomDetails] = useState({ roomId: '', roomPassword: '' });
  const [roomMatchTime, setRoomMatchTime] = useState('');
  const [roomNotice, setRoomNotice] = useState('');
  const [participantsNotice, setParticipantsNotice] = useState('');
  const [participantsPage, setParticipantsPage] = useState(0);
  const [roomSaving, setRoomSaving] = useState(false);
  const [timingSaving, setTimingSaving] = useState(false);
  const [resultNotice, setResultNotice] = useState('');
  const [deleteNotice, setDeleteNotice] = useState('');
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [validationLoading, setValidationLoading] = useState(false);
  const [joinLoading, setJoinLoading] = useState(false);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const isController = user?.role === 'CONTROLLER';
  const [walletProfile, setWalletProfile] = useState(null);
  const { data: lobbyRules = [] } = useAsync(getActiveLobbyRules, [], { cacheKey: 'lobby-rules', persist: true });
  useEffect(() => {
    if (user?.role === 'USER') {
      getWalletProfile().then((profile) => setWalletProfile(profile)).catch(() => { });
    }
  }, [user?.role]);
  const { data = [], loading, error, refresh } = useAsync(
    (force) => (isController ? getControllerMatches(force) : getMatches(force)),
    [isController],
    { cacheKey: isController ? 'controller-matches' : 'matches', persist: true }
  );
  const scheduledMatches = Array.isArray(data) ? data : [];

  const sortedByMode = useMemo(() => {
    const filtered = scheduledMatches.filter((m) => (type === 'ALL' ? true : m.gameType === type));
    return [...filtered].sort((a, b) => Number(isMatchOpen(b)) - Number(isMatchOpen(a)));
  }, [scheduledMatches, type]);

  const isPaginatedFourView = !isController && type === 'ALL' && !showAllMode;
  const openTotalPages = Math.max(1, Math.ceil(sortedByMode.length / 4));
  const safeOpenPage = Math.min(openPage, openTotalPages - 1);

  const matches = useMemo(() => {
    if (isPaginatedFourView) {
      return sortedByMode.slice(safeOpenPage * 4, safeOpenPage * 4 + 4);
    }
    return sortedByMode;
  }, [isPaginatedFourView, safeOpenPage, sortedByMode]);
  const participantByUid = useMemo(() => new Map(participants.map((participant) => [participant.uid, participant])), [participants]);

  const resetJoinModal = () => {
    setSelectedJoinMatch(null);
    setJoinMode('');
    setTeamName('');
    setPlayerUids([]);
    setInviteNote('');
    setTeamValidation(null);
    setJoinNotice('');
    setJoinLoading(false);
    setValidationLoading(false);
  };

  const openJoinModal = (match) => {
    if (Number(match.seatsLeft || 0) <= 0) {
      setNotice('Seat full');
      return;
    }
    setSelectedJoinMatch(match);
    setJoinMode(match.teamOnly ? 'team' : '');
    setTeamName('');
    setPlayerUids(Array(Math.max(0, getTeamSize(match.variant) - 1)).fill(''));
    setInviteNote('');
    setTeamValidation(null);
    setJoinNotice('');
  };

  const closeJoinModal = () => resetJoinModal();

  const openDetailsModal = (match) => {
    setSelectedDetailsMatch(match);
    setDetailsTab('DETAILS');
    setDetailsPlayers([]);
    setDetailsPlayersError('');
    setDetailsPlayersLoading(false);
  };

  const closeDetailsModal = () => {
    setSelectedDetailsMatch(null);
    setDetailsTab('DETAILS');
    setDetailsPlayers([]);
    setDetailsPlayersError('');
    setDetailsPlayersLoading(false);
  };

  const selectDetailsTab = async (tab) => {
    setDetailsTab(tab);
    if (tab !== 'PLAYERS' || !selectedDetailsMatch) return;
    setDetailsPlayersLoading(true);
    setDetailsPlayersError('');
    try {
      const rows = await getMatchPlayers(selectedDetailsMatch.id);
      setDetailsPlayers(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setDetailsPlayersError(err?.message || 'Unable to load registered players right now.');
    } finally {
      setDetailsPlayersLoading(false);
    }
  };

  const openRoomEditor = (match) => {
    setSelectedRoomMatch(match);
    setRoomDetails({ roomId: match.roomId || '', roomPassword: match.roomPassword || '' });
    setRoomMatchTime(toDateTimeLocal(match.matchTime));
    setRoomNotice('');
    setRoomSaving(false);
    setTimingSaving(false);
  };

  const closeRoomEditor = () => {
    setSelectedRoomMatch(null);
    setRoomDetails({ roomId: '', roomPassword: '' });
    setRoomMatchTime('');
    setRoomNotice('');
    setRoomSaving(false);
    setTimingSaving(false);
  };

  const openPrizeEditor = (match) => {
    setSelectedPrizeMatch(match);
    setPrizeForm({
      firstReward: match.firstReward ?? 0,
      perKillReward: match.perKillReward ?? 0,
      secondReward: match.secondReward ?? 0,
      thirdReward: match.thirdReward ?? 0,
      fourthReward: match.fourthReward ?? 0,
      fifthReward: match.fifthReward ?? 0,
    });
    setPrizeNotice('');
    setPrizeSaving(false);
  };

  const closePrizeEditor = () => {
    setSelectedPrizeMatch(null);
    setPrizeForm({ firstReward: 0, perKillReward: 0, secondReward: 0, thirdReward: 0, fourthReward: 0, fifthReward: 0 });
    setPrizeNotice('');
    setPrizeSaving(false);
  };

  const submitPrizePool = async () => {
    if (!selectedPrizeMatch) return;
    const brMode = isBattleRoyale(selectedPrizeMatch);
    const winnerOnly = usesWinnerOnlyResult(selectedPrizeMatch);
    const firstReward = Number(prizeForm.firstReward || 0);
    const perKillReward = brMode ? Number(prizeForm.perKillReward || 0) : 0;
    const secondReward = winnerOnly || brMode ? 0 : Number(prizeForm.secondReward || 0);
    const thirdReward = winnerOnly || brMode ? 0 : Number(prizeForm.thirdReward || 0);
    const fourthReward = winnerOnly || brMode ? 0 : Number(prizeForm.fourthReward || 0);
    const fifthReward = winnerOnly || brMode ? 0 : Number(prizeForm.fifthReward || 0);

    if ([firstReward, perKillReward, secondReward, thirdReward, fourthReward, fifthReward].some((val) => Number.isNaN(val) || val < 0)) {
      setPrizeNotice('Prize amounts must be 0 or greater.');
      return;
    }

    setPrizeSaving(true);
    setPrizeNotice('');
    try {
      await saveMatchPrizePool(selectedPrizeMatch.id, {
        firstReward,
        perKillReward,
        secondReward,
        thirdReward,
        fourthReward,
        fifthReward,
      });
      setPrizeNotice('Prize pool updated successfully.');
      setNotice('Match prize pool updated.');
      refresh();
      setTimeout(closePrizeEditor, 900);
    } catch (err) {
      setPrizeNotice(err.message);
    } finally {
      setPrizeSaving(false);
    }
  };

  const submitMatchTime = async () => {
    if (!selectedRoomMatch) return;
    if (!roomMatchTime) {
      setRoomNotice('Choose a match start time before saving.');
      return;
    }

    setTimingSaving(true);
    setRoomNotice('');
    try {
      const response = await saveMatchTiming(selectedRoomMatch.id, {
        matchTime: new Date(roomMatchTime).toISOString(),
      });
      setRoomNotice(response.message);
      refresh();
    } catch (err) {
      setRoomNotice(err.message);
    } finally {
      setTimingSaving(false);
    }
  };

  const submitRoomDetails = async () => {
    if (!selectedRoomMatch) return;
    if (!roomDetails.roomId.trim() || !roomDetails.roomPassword.trim()) {
      setRoomNotice('Enter both room ID and password.');
      return;
    }

    setRoomSaving(true);
    setRoomNotice('');
    try {
      const response = await saveMatchRoomDetails(selectedRoomMatch.id, {
        roomId: roomDetails.roomId.trim(),
        roomPassword: roomDetails.roomPassword.trim(),
      });
      setRoomNotice(response.message);
      refresh();
      setTimeout(closeRoomEditor, 1200);
    } catch (err) {
      setRoomNotice(err.message);
    } finally {
      setRoomSaving(false);
    }
  };

  const join = async (id) => {
    if (!user) {
      setNotice('Login as a player before registering for a match.');
      setJoinNotice('Login as a player before registering for a match.');
      return false;
    }
    try {
      const res = await joinMatch(id);
      setNotice(res.message);
      setJoinNotice('');
      refresh();
      return true;
    } catch (err) {
      setNotice(err.message);
      setJoinNotice(err.message);
      return false;
    }
  };

  const getLobbyRestriction = (match) => {
    if (!match || isController || user?.role !== 'USER') return null;
    if (match.gameType !== 'CLASH_SQUAD' && match.gameType !== 'LONE_WOLF') return null;
    const totalPts = Number(walletProfile?.winningPoints || 0);
    const rulesList = Array.isArray(lobbyRules) ? lobbyRules.filter((r) => r.active !== false) : [];
    const matched = rulesList
      .filter((r) => totalPts > Number(r.minTotalPoints || 0))
      .sort((a, b) => Number(b.minEntryFee || 0) - Number(a.minEntryFee || 0) || Number(b.minTotalPoints || 0) - Number(a.minTotalPoints || 0));
    if (!matched.length) return null;
    const strictest = matched[0];
    const minFee = Number(strictest.minEntryFee || 0);
    if (Number(match.entryFee || 0) >= minFee) return null;
    const thresholdPts = Number(strictest.minTotalPoints || 0);
    const modeLabel = match.gameType === 'CLASH_SQUAD' ? 'Clash Squad' : 'Lone Wolf';
    return {
      totalPts,
      thresholdPts,
      minFee,
      modeLabel,
      message: `You are not able to join this lobby because your total points (${Math.round(totalPts)} PTS) are above ${thresholdPts} PTS. To give new players a fair chance to participate, players above ${thresholdPts} PTS can only join ${modeLabel} lobbies of ₹${minFee} or above.`,
    };
  };

  const validateTeam = async () => {
    if (!selectedJoinMatch) return;
    if (!teamName.trim()) {
      setJoinNotice('Please enter a team name.');
      return;
    }
    const missing = playerUids.filter((uid) => !uid.trim());
    if (missing.length) {
      setJoinNotice('Enter every player UID separately before validation.');
      return;
    }
    setValidationLoading(true);
    setJoinNotice('');
    try {
      const response = await validateTeamJoin({
        matchId: selectedJoinMatch.id,
        teamName: teamName.trim(),
        playerUids: playerUids.map((uid) => uid.trim()),
        confirm: false,
        note: inviteNote.trim(),
      });
      setTeamValidation(response);
      setJoinNotice(response.message);
    } catch (err) {
      setJoinNotice(err.message);
      setTeamValidation(null);
    } finally {
      setValidationLoading(false);
    }
  };

  const submitTeam = async () => {
    if (!selectedJoinMatch) return;
    if (!teamValidation || !teamValidation.valid) {
      setJoinNotice('Validate team members before confirming registration.');
      return;
    }
    setJoinLoading(true);
    setJoinNotice('');
    try {
      const response = await joinTeam({
        matchId: selectedJoinMatch.id,
        teamName: teamName.trim(),
        playerUids: playerUids.map((uid) => uid.trim()),
        confirm: false,
        note: inviteNote.trim(),
      });
      setJoinNotice(response.message);
      refresh();
      setTimeout(closeJoinModal, 1400);
    } catch (err) {
      setJoinNotice(err.message);
    } finally {
      setJoinLoading(false);
    }
  };

  const openResultEditor = async (match) => {
    setSelectedResultMatch(match);
    setResultNotice('');
    setSelectedPositions({ firstUid: '', secondUid: '', thirdUid: '', fourthUid: '', fifthUid: '' });
    setBrWinnerUids([]);
    setKillsByUid({});
    setLoadingParticipants(true);
    try {
      const data = await getMatchParticipants(match.id);
      const list = Array.isArray(data) ? data : [];
      setParticipants(list);
      setKillsByUid(Object.fromEntries(list.map((participant) => [participant.uid, 0])));
    } catch (err) {
      setResultNotice(err.message);
    } finally {
      setLoadingParticipants(false);
    }
  };

  const openParticipantsViewer = async (match) => {
    setSelectedParticipantsMatch(match);
    setParticipants([]);
    setParticipantsPage(0);
    setParticipantsNotice('');
    setLoadingParticipants(true);
    try {
      const data = await getMatchParticipants(match.id);
      setParticipants(Array.isArray(data) ? data : []);
    } catch (err) {
      setParticipantsNotice(err.message);
    } finally {
      setLoadingParticipants(false);
    }
  };

  const closeParticipantsViewer = () => {
    setSelectedParticipantsMatch(null);
    setParticipants([]);
    setParticipantsPage(0);
    setParticipantsNotice('');
  };

  const closeResultEditor = () => {
    setSelectedResultMatch(null);
    setParticipants([]);
    setSelectedPositions({ firstUid: '', secondUid: '', thirdUid: '', fourthUid: '', fifthUid: '' });
    setKillsByUid({});
    setBrWinnerUids([]);
    setResultNotice('');
  };

  const openDeleteConfirm = (match) => {
    setSelectedDeleteMatch(match);
    setDeleteNotice('');
    setDeleteSaving(false);
  };

  const closeDeleteConfirm = () => {
    setSelectedDeleteMatch(null);
    setDeleteNotice('');
    setDeleteSaving(false);
  };

  const confirmDeleteMatch = async () => {
    if (!selectedDeleteMatch) return;
    setDeleteSaving(true);
    setDeleteNotice('');
    try {
      const response = await deleteControllerMatch(selectedDeleteMatch.id);
      setNotice(response.message || 'Match deleted successfully.');
      closeDeleteConfirm();
      refresh();
    } catch (err) {
      setDeleteNotice(err.message);
    } finally {
      setDeleteSaving(false);
    }
  };

  const setPosition = (position, player) => {
    const entryKey = resultEntryKey(player);
    setSelectedPositions((current) => {
      const next = { ...current };
      Object.entries(current).forEach(([key, selectedUid]) => {
        const selectedPlayer = participantByUid.get(selectedUid);
        if (selectedPlayer && resultEntryKey(selectedPlayer) === entryKey) {
          next[key] = '';
        }
      });
      if (current[position] !== player.uid) {
        next[position] = player.uid;
      }
      return next;
    });
  };

  const setPlayerKills = (uid, value) => {
    setKillsByUid((current) => ({ ...current, [uid]: value }));
  };

  const toggleBrWinner = (player) => {
    if (!selectedResultMatch) return;
    const entryKey = resultEntryKey(player);
    if (selectedResultMatch.teamOnly) {
      setResultNotice('');
      setBrWinnerUids((current) => {
        const currentPlayer = current.length ? participantByUid.get(current[0]) : null;
        if (currentPlayer && resultEntryKey(currentPlayer) === entryKey) {
          return [];
        }
        return [player.uid];
      });
      return;
    }

    const maxWinners = Math.max(1, getTeamSize(selectedResultMatch.variant));
    setBrWinnerUids((current) => {
      const currentWinningKeys = new Set(
        current
          .map((uid) => participantByUid.get(uid))
          .filter(Boolean)
          .map(resultEntryKey)
      );
      if (currentWinningKeys.has(entryKey)) {
        setResultNotice('');
        return current.filter((uid) => {
          const existing = participantByUid.get(uid);
          return !existing || resultEntryKey(existing) !== entryKey;
        });
      }
      if (maxWinners === 1) {
        setResultNotice('');
        return [player.uid];
      }
      const nextKeys = new Set(currentWinningKeys);
      nextKeys.add(entryKey);
      const coveredWinnerCount = participants.filter((p) => nextKeys.has(resultEntryKey(p))).length;
      if (coveredWinnerCount > maxWinners) {
        setResultNotice(`You can mark at most ${maxWinners} Booyah winner${maxWinners === 1 ? '' : 's'} for this match.`);
        return current;
      }
      setResultNotice('');
      return [...current, player.uid];
    });
  };

  const submitResults = async () => {
    if (!selectedResultMatch) return;
    if (isBattleRoyale(selectedResultMatch)) {
      if (!brWinnerUids.length) {
        setResultNotice('Please select the Booyah winning team or player before submitting.');
        return;
      }
      const normalizedKills = {};
      for (const participant of participants) {
        const raw = killsByUid[participant.uid] ?? 0;
        const parsed = Number(raw);
        if (Number.isNaN(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
          setResultNotice(`Kills must be a whole number (0 or more) for ${participant.username}.`);
          return;
        }
        normalizedKills[participant.uid] = parsed;
      }
      try {
        await submitMatchResults({
          matchId: selectedResultMatch.id,
          firstUid: brWinnerUids[0] || '',
          secondUid: brWinnerUids[1] || '',
          thirdUid: brWinnerUids[2] || '',
          fourthUid: brWinnerUids[3] || '',
          fifthUid: '',
          killsByUid: normalizedKills,
        });
        setResultNotice('BR match results recorded successfully. Kill & Booyah rewards and points credited.');
        refresh();
        setTimeout(closeResultEditor, 1200);
      } catch (err) {
        setResultNotice(err.message);
      }
      return;
    }
    const winnerOnly = usesWinnerOnlyResult(selectedResultMatch);

    let resultPayload;
    if (winnerOnly) {
      const pickedUids = getWinnerOnlyPositions(selectedResultMatch)
        .map(({ key }) => selectedPositions[key])
        .filter(Boolean);
      if (!pickedUids.length) {
        setResultNotice('Please select at least 1 winner before submitting.');
        return;
      }
      resultPayload = {
        firstUid: pickedUids[0] || '',
        secondUid: pickedUids[1] || '',
        thirdUid: pickedUids[2] || '',
        fourthUid: pickedUids[3] || '',
        fifthUid: '',
      };
    } else {
      if (!selectedPositions.firstUid) {
        setResultNotice('Please select at least the 1st winner before submitting (2nd–5th are optional).');
        return;
      }
      resultPayload = {
        firstUid: selectedPositions.firstUid || '',
        secondUid: selectedPositions.secondUid || '',
        thirdUid: selectedPositions.thirdUid || '',
        fourthUid: selectedPositions.fourthUid || '',
        fifthUid: selectedPositions.fifthUid || '',
      };
    }

    const selectedPlayers = [
      resultPayload.firstUid,
      resultPayload.secondUid,
      resultPayload.thirdUid,
      resultPayload.fourthUid,
      resultPayload.fifthUid,
    ]
      .filter(Boolean)
      .map((uid) => participantByUid.get(uid));

    if (new Set(selectedPlayers.map(resultEntryKey)).size < selectedPlayers.length) {
      setResultNotice('One team or player can only be selected for one prize position.');
      return;
    }
    try {
      await submitMatchResults({ matchId: selectedResultMatch.id, ...resultPayload });
      setResultNotice('Match results recorded successfully. Winnings and points have been awarded.');
      refresh();
      setTimeout(closeResultEditor, 1200);
    } catch (err) {
      setResultNotice(err.message);
    }
  };

  const groupedParticipants = participants.reduce((groups, participant) => {
    const team = participant.teamName || 'Solo';
    if (!groups[team]) groups[team] = [];
    groups[team].push(participant);
    return groups;
  }, {});

  const selectedMatchTeamSize = selectedJoinMatch ? getTeamSize(selectedJoinMatch.variant) : 1;
  const queueFilled = selectedJoinMatch && selectedMatchTeamSize > 1
    ? (selectedJoinMatch.currentParticipants || 0) % selectedMatchTeamSize
    : selectedJoinMatch?.currentParticipants || 0;
  const queueDisplay = selectedMatchTeamSize > 1 && queueFilled === 0 && (selectedJoinMatch?.currentParticipants || 0) > 0
    ? selectedMatchTeamSize
    : queueFilled;
  const activeResultPositions = usesWinnerOnlyResult(selectedResultMatch) ? getWinnerOnlyPositions(selectedResultMatch) : resultPositions;
  const brWinningEntryKeys = new Set(
    brWinnerUids
      .map((uid) => participantByUid.get(uid))
      .filter(Boolean)
      .map(resultEntryKey)
  );
  const registeredRows = selectedParticipantsMatch ? participants.slice(participantsPage * 8, participantsPage * 8 + 8) : [];
  const registeredTotalPages = selectedParticipantsMatch ? Math.ceil(participants.length / 8) : 0;

  const activeModeLabel = modeTabs.find(([k]) => k === type)?.[1] || 'All Matches';

  return (
    <main className={user ? 'flex-1 flex flex-col text-white min-h-0' : 'hero-grid min-h-screen bg-bg px-3 py-4 text-white flex flex-col'}>
      <div className="mx-auto w-full max-w-5xl flex-1 flex flex-col gap-2.5 sm:gap-3.5 min-h-0">
        <section className="shrink-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                {isController ? `Controller · All Matches (${matches.length})` : `${activeModeLabel} (${sortedByMode.length})`}
              </p>
              {!isController && type === 'ALL' && sortedByMode.length > 4 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAllMode((prev) => !prev);
                    setOpenPage(0);
                  }}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 hover:border-white/30"
                >
                  {showAllMode ? 'Show 4 Per Screen' : `Show All (${sortedByMode.length})`}
                </button>
              )}
            </div>
            {!user && <Link className="btn-primary px-3.5 py-1.5 text-xs" to="/login">Player Login</Link>}
          </div>

          {/* ONLY 4 CLEAN DECENT MODE TABS - NO VARIANTS CLUTTER */}
          <div className="flex w-full items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5">
            {modeTabs.map(([g, label]) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setType(g);
                  setOpenPage(0);
                  setShowAllMode(false);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${type === g
                  ? 'bg-[#D9651A] text-white border border-[#D9651A]'
                  : 'border border-white/15 bg-[#101624] text-slate-300 hover:border-white/30 hover:text-white'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <Alert type={error ? 'error' : 'info'}>{notice}</Alert>
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-950/20 px-3.5 py-2.5 text-xs sm:text-sm text-red-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={refresh}
              className="rounded-lg border border-red-400/50 bg-red-500/20 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500/30 transition"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {[0, 1].map((idx) => (
              <div key={idx} className="overflow-hidden rounded-2xl border border-white/10 bg-[#101624] animate-pulse">
                <div className="h-24 sm:h-36 w-full bg-white/5" />
                <div className="p-2.5 sm:p-3.5 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-white/10" />
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="h-10 rounded-xl bg-white/5" />
                    <div className="h-10 rounded-xl bg-white/5" />
                  </div>
                  <div className="h-8 rounded-xl bg-[#D9651A]/30" />
                </div>
              </div>
            ))}
          </section>
        ) : matches.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
              {matches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  onJoin={() => openJoinModal(match)}
                  onDetails={!isController ? openDetailsModal : undefined}
                  onProgressClick={isController ? openParticipantsViewer : undefined}
                  detailsContent={isController ? <ControllerRoomDetails match={match} /> : undefined}
                  footerContent={isController ? (
                    <div className="mt-2 grid gap-2">
                      <button className="btn-primary w-full py-2 text-xs" type="button" onClick={() => openRoomEditor(match)}>
                        Room ID & Password
                      </button>
                      <button className="btn-ghost w-full py-1.5 text-xs" type="button" onClick={() => openPrizeEditor(match)}>
                        Edit Prize Pool
                      </button>
                      <button className="btn-ghost w-full py-1.5 text-xs" type="button" onClick={() => openResultEditor(match)}>
                        Update Result
                      </button>
                      <button
                        className="btn-ghost w-full border-red-500/40 py-1.5 text-xs text-red-200 hover:border-red-400 hover:bg-red-500/10"
                        type="button"
                        onClick={() => openDeleteConfirm(match)}
                      >
                        DELETE MATCH
                      </button>
                    </div>
                  ) : undefined}
                />
              ))}
            </section>

            {isPaginatedFourView && sortedByMode.length > 4 && (
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#101624] px-3 py-2 text-xs text-slate-300">
                <button
                  type="button"
                  className="btn-ghost px-3 py-1 text-xs"
                  disabled={safeOpenPage <= 0}
                  onClick={() => setOpenPage((p) => Math.max(0, p - 1))}
                >
                  Prev 4
                </button>
                <span className="font-semibold">
                  Screen {safeOpenPage + 1} / {openTotalPages} · {sortedByMode.length} Matches
                </span>
                <button
                  type="button"
                  className="btn-ghost px-3 py-1 text-xs"
                  disabled={safeOpenPage + 1 >= openTotalPages}
                  onClick={() => setOpenPage((p) => Math.min(openTotalPages - 1, p + 1))}
                >
                  Next 4
                </button>
              </div>
            )}
          </div>
        ) : (
          <section className="panel text-center space-y-3">
            <p className="text-lg font-black">Matches will be live soon</p>
            <p className="mx-auto max-w-xl text-xs sm:text-sm leading-6 text-secondary">
              Once a Controller schedules a match, it will appear here under All Matches, Clash Squad, Lone Wolf, or BR Full Map.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {user && ['CONTROLLER', 'MASTER_CONTROLLER', 'ADMIN'].includes(user.role) && (
                <Link className="btn-primary px-4 py-2 text-xs" to="/controller">Create Match</Link>
              )}
            </div>
          </section>
        )}
      </div>

      {selectedJoinMatch && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-3 py-4 sm:px-4 sm:py-6">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/10 bg-card p-4 text-white shadow-2xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-gold">Match Registration</p>
                <h2 className="mt-2 text-2xl font-black">{selectedJoinMatch.title}</h2>
                <p className="text-sm text-slate-400">{String(selectedJoinMatch.gameType || '').replace(/_/g, ' ')} · {String(selectedJoinMatch.variant || '').replace(/_/g, ' ')}</p>
              </div>
              <button className="btn-ghost" type="button" onClick={closeJoinModal}>Close</button>
            </div>

            <div className="mt-5 space-y-5">
              {(() => {
                const lobbyRestriction = getLobbyRestriction(selectedJoinMatch);
                return (
                  <>
                    {lobbyRestriction && (
                      <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 p-4 text-xs sm:text-sm text-amber-100 space-y-1.5">
                        <p className="font-black uppercase tracking-wider text-amber-300">
                          Higher-Level Lobby Requirement ({lobbyRestriction.totalPts} Total PTS)
                        </p>
                        <p className="leading-relaxed">{lobbyRestriction.message}</p>
                      </div>
                    )}
                    <div className="grid gap-3 md:grid-cols-2 text-sm text-slate-300">
                      <div className="rounded-2xl bg-bg/80 p-4">
                        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Entry</p>
                        <p className="mt-2 text-lg font-black">₹{selectedJoinMatch.entryFee}</p>
                      </div>
                      <div className="rounded-2xl bg-bg/80 p-4">
                        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Registration</p>
                        <p className="mt-2 font-black">{selectedJoinMatch.teamOnly ? 'With team invites' : 'Open registration'}</p>
                      </div>
                    </div>
                    {!selectedJoinMatch.teamOnly && !lobbyRestriction && (
                      <div className="space-y-4 rounded-3xl bg-bg/80 p-5">
                        <div>
                          <p className="font-semibold">Register without team</p>
                          <p className="mt-1 text-sm text-slate-400">
                            No player UID is required here. Your own UID is registered and the entry fee is deducted from your wallet.
                          </p>
                        </div>
                        {selectedMatchTeamSize > 1 && (
                          <div className="rounded-2xl bg-card p-4 text-sm text-slate-300">
                            <div className="flex items-center justify-between gap-3">
                              <span>Open squad progress</span>
                              <b>{queueDisplay}/{selectedMatchTeamSize}</b>
                            </div>
                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-gold"
                                style={{ width: `${selectedMatchTeamSize ? Math.min(100, (queueDisplay * 100) / selectedMatchTeamSize) : 0}%` }}
                              />
                            </div>
                          </div>
                        )}
                        {joinNotice && (
                          <p className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs sm:text-sm font-semibold text-amber-200">
                            {joinNotice}
                          </p>
                        )}
                        <button
                          className="btn-primary"
                          type="button"
                          onClick={async () => {
                            if (await join(selectedJoinMatch.id)) {
                              closeJoinModal();
                            }
                          }}
                        >
                          Register
                        </button>
                      </div>
                    )}

                    {(joinMode === 'team' || selectedJoinMatch.teamOnly) && !lobbyRestriction && (
                      <div className="space-y-4 rounded-3xl bg-bg/80 p-5">
                        <p className="font-semibold">Team invite registration</p>
                        <p className="text-sm text-slate-400">
                          Enter the team name and the other {Math.max(1, selectedMatchTeamSize - 1)} player UID{selectedMatchTeamSize - 1 === 1 ? '' : 's'}.
                          They will receive the request in Notifications.
                        </p>
                        <div className="grid gap-3 md:grid-cols-2">
                          <label className="block text-sm text-slate-300">
                            Team name
                            <input
                              className="input mt-2"
                              value={teamName}
                              onChange={(e) => {
                                setTeamName(e.target.value);
                                setTeamValidation(null);
                              }}
                              placeholder="Team name"
                            />
                          </label>
                          <label className="block text-sm text-slate-300">
                            Team size
                            <div className="mt-2 rounded-2xl bg-bg/90 p-3 text-sm text-slate-400">
                              You + {Math.max(1, selectedMatchTeamSize - 1)} invited player{selectedMatchTeamSize - 1 === 1 ? '' : 's'}
                            </div>
                          </label>
                        </div>
                        <div className="grid gap-3">
                          {playerUids.map((uid, index) => (
                            <input
                              key={index}
                              className="input"
                              value={uid}
                              onChange={(e) => {
                                const next = [...playerUids];
                                next[index] = e.target.value;
                                setPlayerUids(next);
                                setTeamValidation(null);
                              }}
                              placeholder={`Other player ${index + 1} UID`}
                            />
                          ))}
                        </div>
                        <textarea
                          className="input min-h-20 resize-y"
                          maxLength={240}
                          value={inviteNote}
                          onChange={(e) => setInviteNote(e.target.value)}
                          placeholder="Optional short note for invited players"
                        />
                        <div className="flex flex-wrap gap-3">
                          <button className="btn-primary" type="button" onClick={validateTeam} disabled={validationLoading}>
                            {validationLoading ? 'Validating…' : 'Verify Team UIDs'}
                          </button>
                          {teamValidation?.valid && (
                            <button className="rounded-full border border-gold/50 bg-gold px-5 py-3 text-sm font-black text-bg shadow-lg shadow-gold/20 transition hover:-translate-y-0.5 hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0" type="button" onClick={submitTeam} disabled={joinLoading}>
                              {joinLoading ? 'Sending...' : 'Send invite requests'}
                            </button>
                          )}
                        </div>
                        {joinNotice && <p className="text-sm text-slate-300">{joinNotice}</p>}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {selectedRoomMatch && isController && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-3 py-4 sm:px-4 sm:py-6">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-card p-4 text-white shadow-2xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-gold">Room Access</p>
                <h2 className="mt-2 text-2xl font-black">{selectedRoomMatch.title}</h2>
                <p className="text-sm text-slate-400">{String(selectedRoomMatch.gameType || '').replace(/_/g, ' ')} · {String(selectedRoomMatch.variant || '').replace(/_/g, ' ')}</p>
              </div>
              <button className="btn-ghost" type="button" onClick={closeRoomEditor}>Close</button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block text-sm text-slate-300">
                Match start time
                <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
                  <input
                    className="input"
                    type="datetime-local"
                    value={roomMatchTime}
                    onChange={(e) => setRoomMatchTime(e.target.value)}
                  />
                  <button className="btn-ghost" type="button" onClick={submitMatchTime} disabled={timingSaving}>
                    {timingSaving ? 'Saving...' : 'Save Time'}
                  </button>
                </div>
              </label>
              <label className="block text-sm text-slate-300">
                Room ID
                <input
                  className="input mt-2"
                  value={roomDetails.roomId}
                  onChange={(e) => setRoomDetails({ ...roomDetails, roomId: e.target.value })}
                  placeholder="Enter room ID"
                  maxLength={80}
                />
              </label>
              <label className="block text-sm text-slate-300">
                Password
                <input
                  className="input mt-2"
                  value={roomDetails.roomPassword}
                  onChange={(e) => setRoomDetails({ ...roomDetails, roomPassword: e.target.value })}
                  placeholder="Enter room password"
                  maxLength={80}
                />
              </label>
              <div className="rounded-2xl bg-bg/80 p-4 text-sm text-secondary">
                Registered players for this match will receive these details in their upcoming match card and notification center.
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button className="btn-primary" type="button" onClick={submitRoomDetails} disabled={roomSaving}>
                  {roomSaving ? 'Sending...' : 'Send to Registered Players'}
                </button>
                {roomNotice && <p className="text-sm text-slate-300">{roomNotice}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedPrizeMatch && isController && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-3 py-4 sm:px-4 sm:py-6">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-card p-4 text-white shadow-2xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-gold">Edit Prize Pool</p>
                <h2 className="mt-2 text-2xl font-black">{selectedPrizeMatch.title}</h2>
                <p className="text-sm text-slate-400">
                  {String(selectedPrizeMatch.gameType || '').replace(/_/g, ' ')} · {String(selectedPrizeMatch.variant || '').replace(/_/g, ' ')}
                </p>
              </div>
              <button className="btn-ghost" type="button" onClick={closePrizeEditor} disabled={prizeSaving}>Close</button>
            </div>

            <div className="mt-5 space-y-4">
              {isBattleRoyale(selectedPrizeMatch) ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm text-slate-300">
                    Per Kill Reward (₹)
                    <input
                      className="input mt-2"
                      type="number"
                      min="0"
                      step="0.01"
                      value={prizeForm.perKillReward}
                      onChange={(e) => setPrizeForm({ ...prizeForm, perKillReward: e.target.value })}
                    />
                  </label>
                  <label className="block text-sm text-slate-300">
                    Booyah / Winning Reward (₹)
                    <input
                      className="input mt-2"
                      type="number"
                      min="0"
                      step="0.01"
                      value={prizeForm.firstReward}
                      onChange={(e) => setPrizeForm({ ...prizeForm, firstReward: e.target.value })}
                    />
                  </label>
                </div>
              ) : (
                <>
                  <label className="block text-sm text-slate-300">
                    {usesWinnerOnlyResult(selectedPrizeMatch) ? 'Winner Prize (₹)' : '1st Prize (₹)'}
                    <input
                      className="input mt-2"
                      type="number"
                      min="0"
                      step="1"
                      value={prizeForm.firstReward}
                      onChange={(e) => setPrizeForm({ ...prizeForm, firstReward: e.target.value })}
                    />
                  </label>

                  {!usesWinnerOnlyResult(selectedPrizeMatch) && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm text-slate-300">
                        2nd Prize (₹)
                        <input
                          className="input mt-2"
                          type="number"
                          min="0"
                          step="1"
                          value={prizeForm.secondReward}
                          onChange={(e) => setPrizeForm({ ...prizeForm, secondReward: e.target.value })}
                        />
                      </label>
                      <label className="block text-sm text-slate-300">
                        3rd Prize (₹)
                        <input
                          className="input mt-2"
                          type="number"
                          min="0"
                          step="1"
                          value={prizeForm.thirdReward}
                          onChange={(e) => setPrizeForm({ ...prizeForm, thirdReward: e.target.value })}
                        />
                      </label>
                      <label className="block text-sm text-slate-300">
                        4th Prize (₹)
                        <input
                          className="input mt-2"
                          type="number"
                          min="0"
                          step="1"
                          value={prizeForm.fourthReward}
                          onChange={(e) => setPrizeForm({ ...prizeForm, fourthReward: e.target.value })}
                        />
                      </label>
                      <label className="block text-sm text-slate-300">
                        5th Prize (₹)
                        <input
                          className="input mt-2"
                          type="number"
                          min="0"
                          step="1"
                          value={prizeForm.fifthReward}
                          onChange={(e) => setPrizeForm({ ...prizeForm, fifthReward: e.target.value })}
                        />
                      </label>
                    </div>
                  )}
                </>
              )}

              <div className="rounded-2xl bg-bg/80 p-4 text-sm text-secondary">
                You can update prizes anytime before results are submitted, even if players have already joined ({selectedPrizeMatch.currentParticipants || 0} joined).
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button className="btn-primary" type="button" onClick={submitPrizePool} disabled={prizeSaving}>
                  {prizeSaving ? 'Saving...' : 'Save Prize Pool'}
                </button>
                {prizeNotice && <p className="text-sm text-slate-300">{prizeNotice}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedParticipantsMatch && isController && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-3 py-4 sm:px-4 sm:py-6">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-card p-4 text-white shadow-2xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-gold">Registered Players</p>
                <h2 className="mt-2 text-2xl font-black">{selectedParticipantsMatch.title}</h2>
                <p className="text-sm text-slate-400">{participants.length} registered · Showing 8 per page</p>
              </div>
              <button className="btn-ghost" type="button" onClick={closeParticipantsViewer}>Close</button>
            </div>

            <div className="mt-5 overflow-hidden rounded-3xl border border-white/10 bg-bg/70">
              <div className="grid grid-cols-[1fr_1fr] gap-3 border-b border-white/10 px-4 py-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                <span>Name</span>
                <span>Gaming UID</span>
              </div>
              {loadingParticipants ? (
                <p className="p-5 text-center text-sm text-secondary">Loading registered players...</p>
              ) : registeredRows.length ? (
                <div className="divide-y divide-white/10">
                  {registeredRows.map((player) => (
                    <div key={`${player.userId}-${player.uid}`} className="grid grid-cols-[1fr_1fr] gap-3 px-4 py-3 text-sm">
                      <span className="font-semibold text-white">{player.username}</span>
                      <span className="break-words text-slate-300">{player.uid}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-5 text-center text-sm text-secondary">No players registered yet.</p>
              )}
            </div>

            {participantsNotice && <p className="mt-4 text-sm text-red-200">{participantsNotice}</p>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-secondary">
              <button
                className="btn-ghost px-3 py-1.5"
                type="button"
                disabled={participantsPage <= 0}
                onClick={() => setParticipantsPage((page) => Math.max(0, page - 1))}
              >
                Prev
              </button>
              <span>Page {registeredTotalPages ? participantsPage + 1 : 1} / {Math.max(registeredTotalPages, 1)}</span>
              <button
                className="btn-ghost px-3 py-1.5"
                type="button"
                disabled={!registeredTotalPages || participantsPage + 1 >= registeredTotalPages}
                onClick={() => setParticipantsPage((page) => page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedDeleteMatch && isController && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-3 py-4 sm:px-4 sm:py-6">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-card p-4 text-white shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-red-200">Delete Match</p>
                <h2 className="mt-2 text-2xl font-black">{selectedDeleteMatch.title}</h2>
              </div>
              <button className="btn-ghost" type="button" onClick={closeDeleteConfirm} disabled={deleteSaving}>Close</button>
            </div>
            <p className="mt-5 text-slate-300">Are you sure you want to delete this match?</p>
            <div className="mt-5 rounded-2xl bg-bg/80 p-4 text-sm text-secondary">
              Registered players will be removed from this match. If any entry fee was deducted, it will be refunded by the backend.
            </div>
            {deleteNotice && <p className="mt-4 text-sm text-red-200">{deleteNotice}</p>}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button className="btn-ghost" type="button" onClick={closeDeleteConfirm} disabled={deleteSaving}>
                Cancel
              </button>
              <button
                className="btn-primary bg-red-600 hover:bg-red-500"
                type="button"
                onClick={confirmDeleteMatch}
                disabled={deleteSaving}
              >
                {deleteSaving ? 'Deleting...' : 'DELETE MATCH'}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedResultMatch && isController && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-3 py-4 sm:px-4 sm:py-6">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/10 bg-card p-4 text-white shadow-2xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-gold">Match Results</p>
                <h2 className="mt-2 text-2xl font-black">{selectedResultMatch.title}</h2>
                <p className="text-sm text-slate-400">{String(selectedResultMatch.gameType || '').replace(/_/g, ' ')} · {String(selectedResultMatch.variant || '').replace(/_/g, ' ')}</p>
              </div>
              <button className="btn-ghost" type="button" onClick={closeResultEditor}>Close</button>
            </div>

            <div className="mt-5 space-y-4">
              {isBattleRoyale(selectedResultMatch) ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                      <p className="text-slate-400">Per Kill Reward</p>
                      <p className="mt-2 text-lg font-black text-emerald-300">{money(selectedResultMatch.perKillReward ?? 0)}</p>
                    </div>
                    <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                      <p className="text-slate-400">If Booyah Bonus</p>
                      <p className="mt-2 text-lg font-black text-amber-300">+ {money(selectedResultMatch.firstReward ?? 0)}</p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-bg/80 px-4 py-3 text-xs text-slate-300">
                    {selectedResultMatch.teamOnly
                      ? 'Enter kills for each player and mark only 1 team as Booyah winner (all members of that team receive the Booyah bonus + their own kill rewards).'
                      : `Enter kills for each player and mark Booyah winner${getTeamSize(selectedResultMatch.variant) > 1 ? `s (up to ${getTeamSize(selectedResultMatch.variant)} players)` : ' (1 player)'}.`}
                  </div>
                </>
              ) : (
                <>
                  <div className={`grid gap-3 ${usesWinnerOnlyResult(selectedResultMatch) ? '' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'}`}>
                    <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                      <p className="text-slate-400">{usesWinnerOnlyResult(selectedResultMatch) ? 'Winner prize' : '1st prize'}</p>
                      <p className="mt-2 text-lg font-black">₹{selectedResultMatch.firstReward}</p>
                    </div>
                    {!usesWinnerOnlyResult(selectedResultMatch) && (
                      <>
                        <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                          <p className="text-slate-400">2nd prize</p>
                          <p className="mt-2 text-lg font-black">₹{selectedResultMatch.secondReward}</p>
                        </div>
                        <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                          <p className="text-slate-400">3rd prize</p>
                          <p className="mt-2 text-lg font-black">₹{selectedResultMatch.thirdReward}</p>
                        </div>
                        <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                          <p className="text-slate-400">4th prize</p>
                          <p className="mt-2 text-lg font-black">₹{selectedResultMatch.fourthReward ?? 0}</p>
                        </div>
                        <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                          <p className="text-slate-400">5th prize</p>
                          <p className="mt-2 text-lg font-black">₹{selectedResultMatch.fifthReward ?? 0}</p>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="rounded-2xl bg-bg/80 px-4 py-3 text-xs text-slate-300">
                    {usesWinnerOnlyResult(selectedResultMatch)
                      ? 'Select 1 or more winners and submit anytime — works even if match slots are not full.'
                      : 'Select 1st winner (2nd–5th are optional) and submit anytime — works even if match slots are not full.'}
                  </div>
                </>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                  <p className="text-slate-400">Register before</p>
                  <p className="mt-2 font-black">{when(selectedResultMatch.registerBefore)}</p>
                </div>
                <div className="rounded-2xl bg-bg/80 p-4 text-sm">
                  <p className="text-slate-400">Match time</p>
                  <p className="mt-2 font-black">{when(selectedResultMatch.matchTime)}</p>
                </div>
              </div>

              {loadingParticipants ? (
                <section className="rounded-3xl bg-bg/80 p-6 text-center text-sm text-secondary">Loading participants...</section>
              ) : (
                <div className="space-y-4">
                  {participants.length ? (
                    Object.entries(groupedParticipants).map(([teamName, players]) => (
                      <div key={teamName} className="rounded-3xl border border-white/10 bg-bg/70 p-4">
                        <p className="text-sm font-bold text-white">Team: {teamName}</p>
                        <div className="mt-4 space-y-3">
                          {players.map((player) => {
                            if (isBattleRoyale(selectedResultMatch)) {
                              const killCount = Number(killsByUid[player.uid] ?? 0);
                              const validKills = Number.isNaN(killCount) || killCount < 0 ? 0 : killCount;
                              const isBooyah = brWinningEntryKeys.has(resultEntryKey(player));
                              const estimatedPayout =
                                validKills * Number(selectedResultMatch.perKillReward || 0)
                                + (isBooyah ? Number(selectedResultMatch.firstReward || 0) : 0);
                              return (
                                <div key={player.uid} className={`grid gap-3 rounded-2xl p-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center ${isBooyah ? 'border border-amber-400/50 bg-amber-500/10' : 'bg-card'}`}>
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="font-semibold">{player.username}</p>
                                      {isBooyah && (
                                        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                                          Booyah Winner
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm text-slate-400">Gaming UID: {player.uid}</p>
                                    <p className="mt-1 text-xs font-semibold text-emerald-300">Payout & Points: {money(estimatedPayout)}</p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <label className="flex items-center gap-2 text-xs text-slate-300">
                                      <span>Kills</span>
                                      <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        className="input w-20 py-1.5 text-center text-sm"
                                        value={killsByUid[player.uid] ?? 0}
                                        onChange={(e) => setPlayerKills(player.uid, e.target.value)}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => toggleBrWinner(player)}
                                      className={`rounded-full px-3 py-2 text-xs font-bold transition ${isBooyah ? 'bg-amber-400 text-bg' : 'bg-white/5 text-slate-200 hover:bg-white/10'}`}
                                    >
                                      {isBooyah ? 'Booyah Winner ✓' : 'Select Booyah'}
                                    </button>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div key={player.uid} className="grid gap-3 rounded-2xl bg-card p-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                                <div>
                                  <p className="font-semibold">{player.username}</p>
                                  <p className="text-sm text-slate-400">Gaming UID: {player.uid}</p>
                                </div>
                                <div className="flex flex-wrap gap-2 text-sm">
                                  {activeResultPositions.map(({ key, label }) => {
                                    const entryKey = resultEntryKey(player);
                                    const selectedEntryPosition = activeResultPositions.find(({ key: selectedKey }) => {
                                      const selectedPlayer = participantByUid.get(selectedPositions[selectedKey]);
                                      return selectedPlayer && resultEntryKey(selectedPlayer) === entryKey;
                                    })?.key;
                                    const selectedHere = selectedEntryPosition === key;
                                    const selectedElsewhere = selectedEntryPosition && selectedEntryPosition !== key;
                                    return (
                                      <button
                                        key={key}
                                        type="button"
                                        className={`rounded-full px-3 py-2 text-xs ${selectedHere ? 'bg-primary text-white' : selectedElsewhere ? 'bg-white/10 text-slate-500' : 'bg-white/5 text-slate-300'}`}
                                        onClick={() => setPosition(key, player)}
                                        title={selectedElsewhere ? 'Move this team/player to this position' : undefined}
                                      >
                                        {label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  ) : (
                    <section className="rounded-3xl bg-bg/80 p-6 text-center text-sm text-secondary">No participants registered for this match yet.</section>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button className="btn-primary" type="button" onClick={submitResults}>Submit Results</button>
                {resultNotice && <p className="text-sm text-slate-300">{resultNotice}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedDetailsMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 px-3 py-4 sm:px-4">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-[#101624] p-4 sm:p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#D9651A]/40 bg-[#D9651A]/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                    {String(selectedDetailsMatch.variant || '').replace(/_/g, ' ')}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">#{selectedDetailsMatch.id}</span>
                </div>
                <h2 className="mt-1.5 text-lg sm:text-xl font-black tracking-tight text-white uppercase">
                  {selectedDetailsMatch.title}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-amber-300">
                  Powered by: NEXUS eSPORTS (Official Tournament)
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Match Time: {when(selectedDetailsMatch.matchTime)} · Slots: {selectedDetailsMatch.currentParticipants || 0}/{selectedDetailsMatch.roomSize}
                </p>
              </div>
              <button className="btn-ghost shrink-0 px-3 py-1.5 text-xs" type="button" onClick={closeDetailsModal}>Close</button>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#0B0F19] p-1">
              <button
                type="button"
                onClick={() => selectDetailsTab('DETAILS')}
                className={`rounded-xl py-2 text-xs font-black tracking-wider transition ${detailsTab === 'DETAILS'
                  ? 'bg-[#D9651A] text-white shadow'
                  : 'text-slate-300 hover:text-white'
                  }`}
              >
                DETAILS
              </button>
              <button
                type="button"
                onClick={() => selectDetailsTab('PLAYERS')}
                className={`rounded-xl py-2 text-xs font-black tracking-wider transition ${detailsTab === 'PLAYERS'
                  ? 'bg-[#D9651A] text-white shadow'
                  : 'text-slate-300 hover:text-white'
                  }`}
              >
                PLAYERS ({selectedDetailsMatch.currentParticipants || 0})
              </button>
            </div>

            {detailsTab === 'DETAILS' ? (
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-2.5 sm:p-3">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Entry Fee</p>
                    <p className="mt-1 font-mono text-sm font-black text-amber-300">{money(selectedDetailsMatch.entryFee ?? 0)}</p>
                  </div>
                  <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-2.5 sm:p-3">
                    <p className="text-[10px] uppercase tracking-wider text-emerald-200">Per Kill</p>
                    <p className="mt-1 font-mono text-sm font-black text-emerald-300">{money(selectedDetailsMatch.perKillReward ?? 0)}</p>
                  </div>
                  <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-2.5 sm:p-3">
                    <p className="text-[10px] uppercase tracking-wider text-amber-200">If You Win</p>
                    <p className="mt-1 font-mono text-sm font-black text-amber-300">+ {money(selectedDetailsMatch.firstReward ?? 0)}</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-3 leading-5 text-slate-300">
                  Earn <span className="font-bold text-emerald-300">{money(selectedDetailsMatch.perKillReward ?? 0)}</span> for every kill +{' '}
                  <span className="font-bold text-amber-300">{money(selectedDetailsMatch.firstReward ?? 0)}</span> if you win the game (Booyah!).
                </div>

                <div className="rounded-2xl border border-amber-400/25 bg-gradient-to-r from-[#D9651A]/15 to-[#0B0F19] px-3.5 py-2.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-amber-300">⚖️ MATCH RULES</p>
                  <p className="mt-0.5 text-sm font-black text-white">🎮 NEXUS – FULL MATCH RULES</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-3.5 space-y-2">
                  <p className="text-xs font-black uppercase tracking-wider text-sky-300">📌 ELIGIBILITY</p>
                  <ul className="space-y-1.5 text-slate-200">
                    <li className="flex items-start gap-2"><span className="text-sky-400">•</span><span>Level 40+ account required</span></li>
                    <li className="flex items-start gap-2"><span className="text-sky-400">•</span><span>Mobile players only</span></li>
                    <li className="flex items-start gap-2"><span className="text-sky-400">•</span><span>Headshot Rate must be below 70%</span></li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-3.5 space-y-2">
                  <p className="text-xs font-black uppercase tracking-wider text-emerald-300">🎯 MATCH SETTINGS</p>
                  <div className="grid grid-cols-1 gap-1.5 text-slate-200">
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
                      <span>Character Skills</span>
                      <span className="font-bold text-emerald-300">→ Enabled</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
                      <span>Gun Attributes</span>
                      <span className="font-bold text-rose-300">→ Disabled</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
                      <span>Airdrop</span>
                      <span className="font-bold text-emerald-300">→ Enabled</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
                      <span>Limited Ammo (No unlimited ammo)</span>
                      <span className="font-bold text-emerald-300">→ Enabled</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
                      <span>Limited Gloo Wall (No unlimited gloo wall)</span>
                      <span className="font-bold text-emerald-300">→ Enabled</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
                      <span>Revival Chances</span>
                      <span className="font-bold text-rose-300">→ Disabled (No revival)</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
                      <span>Loadouts & Vehicles</span>
                      <span className="font-bold text-emerald-300">→ Enabled</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-red-500/30 bg-red-950/25 p-3.5 space-y-2">
                  <p className="text-xs font-black uppercase tracking-wider text-red-300">❌ STRICTLY NOT ALLOWED</p>
                  <ul className="space-y-1.5 text-red-100">
                    <li className="flex items-start gap-2"><span className="text-red-400">•</span><span>Hacks / Mods / Cheats</span></li>
                    <li className="flex items-start gap-2"><span className="text-red-400">•</span><span>Teaming or Free Kills</span></li>
                    <li className="flex items-start gap-2"><span className="text-red-400">•</span><span>Emulator Players</span></li>
                    <li className="flex items-start gap-2"><span className="text-red-400">•</span><span>Unregistered Players</span></li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-3.5 space-y-2">
                  <p className="text-xs font-black uppercase tracking-wider text-amber-300">⚠️ IMPORTANT RULES</p>
                  <ul className="space-y-1.5 text-amber-100">
                    <li className="flex items-start gap-2"><span className="text-amber-400">•</span><span>Rule violation may lead to Ban or Prize Cancellation</span></li>
                    <li className="flex items-start gap-2"><span className="text-amber-400">•</span><span>No refund for missed matches</span></li>
                    <li className="flex items-start gap-2"><span className="text-amber-400">•</span><span>Misbehavior may result in removal from Nexus eSports</span></li>
                  </ul>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0B0F19] px-3.5 py-2.5">
                  <span className="font-bold text-slate-300">
                    Registered Players ({detailsPlayers.length || selectedDetailsMatch.currentParticipants || 0}/{selectedDetailsMatch.roomSize})
                  </span>
                  <button
                    type="button"
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-white/10"
                    disabled={detailsPlayersLoading}
                    onClick={async () => {
                      setDetailsPlayersLoading(true);
                      setDetailsPlayersError('');
                      try {
                        const rows = await getMatchPlayers(selectedDetailsMatch.id, true);
                        setDetailsPlayers(Array.isArray(rows) ? rows : []);
                      } catch (err) {
                        setDetailsPlayersError(err?.message || 'Unable to load players right now.');
                      } finally {
                        setDetailsPlayersLoading(false);
                      }
                    }}
                  >
                    {detailsPlayersLoading ? 'Loading...' : 'Refresh'}
                  </button>
                </div>

                {detailsPlayersLoading ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-6 text-center text-slate-400">
                    Loading joined players...
                  </div>
                ) : detailsPlayersError ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-4 text-center text-slate-300">
                    {detailsPlayersError}
                  </div>
                ) : detailsPlayers.length ? (
                  <div className="max-h-80 overflow-y-auto space-y-2 pr-0.5">
                    {detailsPlayers.map((player, idx) => (
                      <div
                        key={`${player.gameUid}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0B0F19] px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 font-mono text-[11px] font-bold text-amber-300">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-white">{player.username}</p>
                            <p className="text-[11px] text-slate-400">UID: {player.gameUid}</p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
                          {player.teamName || 'Solo'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-[#0B0F19] p-6 text-center text-slate-400">
                    No players have joined this match yet.
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-white/10 pt-3">
              <button className="btn-ghost px-4 py-2 text-xs" type="button" onClick={closeDetailsModal}>Close</button>
              {isMatchOpen(selectedDetailsMatch) && (
                <button
                  type="button"
                  className="btn-primary px-4 py-2 text-xs"
                  onClick={() => {
                    const target = selectedDetailsMatch;
                    closeDetailsModal();
                    openJoinModal(target);
                  }}
                >
                  {selectedDetailsMatch.teamOnly ? 'JOIN WITH TEAM' : 'JOIN MATCH'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}