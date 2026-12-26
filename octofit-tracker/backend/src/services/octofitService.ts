import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const input = _input as { userId?: unknown; teamId?: unknown; type?: unknown; minutes?: unknown };
  if (
    typeof input.userId !== 'string'
    || typeof input.teamId !== 'string'
    || !mongoose.isValidObjectId(input.userId)
    || !mongoose.isValidObjectId(input.teamId)
  ) {
    throw Object.assign(new Error('A valid userId and teamId are required'), { status: 400 });
  }

  if (typeof input.type !== 'string' || input.type.trim().length === 0) {
    throw Object.assign(new Error('Activity type is required'), { status: 400 });
  }

  if (typeof input.minutes !== 'number' || !Number.isFinite(input.minutes) || input.minutes <= 0) {
    throw Object.assign(new Error('Minutes must be a positive number'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(input.userId),
    Team.findById(input.teamId),
  ]);
  if (!user || !team) {
    throw Object.assign(new Error('User or team not found'), { status: 400 });
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: input.type.trim(),
    minutes: input.minutes,
    points: input.minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw Object.assign(new Error('Invalid team'), { status: 400 });
  }

  const input = _input as { name?: unknown; mascot?: unknown; members?: unknown };
  if (typeof input.name !== 'string' || input.name.trim().length === 0) {
    throw Object.assign(new Error('Team name is required'), { status: 400 });
  }
  if (typeof input.mascot !== 'string' || input.mascot.trim().length === 0) {
    throw Object.assign(new Error('Team mascot is required'), { status: 400 });
  }

  const memberIds = input.members === undefined
    ? []
    : input.members;
  if (!Array.isArray(memberIds) || memberIds.some((id) => typeof id !== 'string' || !mongoose.isValidObjectId(id))) {
    throw Object.assign(new Error('Team members must be valid user IDs'), { status: 400 });
  }

  const uniqueMemberIds = [...new Set(memberIds as string[])];
  const existingMembers = await User.find({ _id: { $in: uniqueMemberIds } }).select('_id');
  if (existingMembers.length !== uniqueMemberIds.length) {
    throw Object.assign(new Error('One or more team members were not found'), { status: 400 });
  }

  return Team.create({
    name: input.name.trim(),
    mascot: input.mascot.trim(),
    members: uniqueMemberIds,
  });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teams = await Team.find({ _id: { $in: totals.map((entry) => entry._id) } }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return totals
    .map((entry) => ({
      teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  const user = await User.findOne({ email: _userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  let focus = typeof user.fitnessGoal === 'string' ? user.fitnessGoal.trim().toLowerCase() : '';
  let reason = `${user.fitnessGoal || 'Your'} goal`;

  if (recentActivity?.type) {
    const activityType = recentActivity.type.trim().toLowerCase();
    if (activityType === 'run' || activityType === 'walk' || activityType === 'cycle') {
      focus = 'endurance';
      reason = `Based on your recent ${activityType} activity`;
    } else if (activityType === 'strength') {
      focus = 'strength';
      reason = 'Based on your recent strength activity';
    }
  }

  const suggestions = await Workout.find({ focus }).limit(1).lean();
  if (suggestions.length > 0) {
    return suggestions.map((suggestion) => ({ ...suggestion, reason }));
  }

  const fallback = await Workout.find().limit(1).lean();
  return fallback.map((suggestion) => ({
    ...suggestion,
    reason: `${reason} and available activity pattern`,
  }));
}

export { User };
