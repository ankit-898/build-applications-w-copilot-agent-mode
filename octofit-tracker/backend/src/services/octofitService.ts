import { isObjectIdOrHexString } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw Object.assign(new Error('Activity input must be an object'), { status: 400 });
  }

  const { userId, teamId, type, minutes } = input as Record<string, unknown>;
  if (
    typeof userId !== 'string'
    || !isObjectIdOrHexString(userId)
    || typeof teamId !== 'string'
    || !isObjectIdOrHexString(teamId)
    || typeof type !== 'string'
    || type.trim().length === 0
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    throw Object.assign(new Error('Invalid activity input'), { status: 400 });
  }

  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) {
    throw Object.assign(new Error('Activity user or team was not found'), { status: 404 });
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw Object.assign(new Error('Team input must be an object'), { status: 400 });
  }

  const { name, mascot, members } = input as Record<string, unknown>;
  if (
    typeof name !== 'string'
    || name.trim().length === 0
    || typeof mascot !== 'string'
    || mascot.trim().length === 0
  ) {
    throw Object.assign(new Error('Team name and mascot are required'), { status: 400 });
  }

  let memberIds: string[] | undefined;
  if (members !== undefined) {
    if (
      !Array.isArray(members)
      || !members.every((member): member is string => typeof member === 'string' && isObjectIdOrHexString(member))
    ) {
      throw Object.assign(new Error('Team members must be valid user IDs'), { status: 400 });
    }
    memberIds = members;
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    ...(memberIds === undefined ? {} : { members: memberIds }),
  });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ teamName: string; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    {
      $lookup: {
        from: Team.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'team',
      },
    },
    { $unwind: '$team' },
    { $project: { _id: 0, teamName: '$team.name', totalPoints: 1 } },
    { $sort: { totalPoints: -1, teamName: 1 } },
  ]);

  return totals.map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User was not found'), { status: 404 });
  }

  let focus = user.fitnessGoal;
  let reason = `Recommended to support your ${focus} fitness goal.`;
  let workouts = await Workout.find({ focus }).sort({ title: 1 }).lean();

  if (workouts.length === 0) {
    const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
    if (recentActivity) {
      focus = recentActivity.type;
      reason = `Recommended based on your recent ${focus} activity.`;
      workouts = await Workout.find({ focus }).sort({ title: 1 }).lean();
    }
  }

  return workouts.map((workout) => ({ ...workout, reason }));
}

export { User };
