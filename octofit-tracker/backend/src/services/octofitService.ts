import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

type ActivityInput = {
  userId?: unknown;
  teamId?: unknown;
  type?: unknown;
  minutes?: unknown;
};

type TeamInput = {
  name?: unknown;
  mascot?: unknown;
  members?: unknown;
};

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Invalid activity', 400);
  const value = input as ActivityInput;
  if (
    typeof value.userId !== 'string'
    || typeof value.teamId !== 'string'
    || typeof value.type !== 'string'
    || !value.type.trim()
    || typeof value.minutes !== 'number'
    || !Number.isFinite(value.minutes)
    || value.minutes < 1
  ) {
    throw httpError('Invalid activity', 400);
  }
  if (!mongoose.isValidObjectId(value.userId) || !mongoose.isValidObjectId(value.teamId)) {
    throw httpError('Invalid user or team ID', 400);
  }
  const [user, team] = await Promise.all([
    User.findById(value.userId),
    Team.findById(value.teamId),
  ]);
  if (!user || !team) throw httpError('User or team not found', 404);

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: value.type.trim(),
    minutes: value.minutes,
    points: value.minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Team name is required', 400);
  const value = input as TeamInput;
  if (typeof value.name !== 'string' || !value.name.trim()) {
    throw httpError('Team name is required', 400);
  }
  if (typeof value.mascot !== 'string' || !value.mascot.trim()) {
    throw httpError('Team mascot is required', 400);
  }

  const members = Array.isArray(value.members)
    ? value.members.filter((member): member is string => typeof member === 'string')
    : [];
  if (members.some((member) => !mongoose.isValidObjectId(member))) {
    throw httpError('Invalid team member ID', 400);
  }
  if (members.length > 0) {
    const found = await User.countDocuments({ _id: { $in: members } });
    if (found !== members.length) throw httpError('One or more team members were not found', 404);
  }

  const team = await Team.create({
    name: value.name.trim(),
    mascot: value.mascot.trim(),
    members,
  });
  return team.toObject();
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    { $lookup: { from: Team.collection.name, localField: '_id', foreignField: '_id', as: 'team' } },
    { $unwind: '$team' },
    { $sort: { totalPoints: -1, 'team.name': 1 } },
  ]);
  return totals.map((entry, index) => ({
    teamName: entry.team.name,
    totalPoints: entry.totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.toLowerCase().trim() });
  if (!user) throw httpError('User not found', 404);

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 });
  const focusByActivity: Record<string, string> = {
    run: 'endurance',
    cycle: 'endurance',
    walk: 'mobility',
    strength: 'strength',
  };
  const focus = recentActivity?.type
    ? (focusByActivity[recentActivity.type.toLowerCase()] ?? user.fitnessGoal)
    : user.fitnessGoal;
  const matching = await Workout.find({ focus }).lean();
  const workouts = matching.length > 0
    ? matching
    : await Workout.find().lean();

  const reason = recentActivity?.type
    ? `Based on your recent ${recentActivity.type} activity`
    : `Matches your ${focus} fitness goal`;
  return workouts.map((workout) => ({ ...workout, reason }));
}

export { User };
