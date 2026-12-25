import { axiosClient, API_UNREACHABLE_FROM_HERE } from './axiosClient'

export const publicApi = {
  // { alumniRecords, alumniMembers, studentMembers, institutes, departments, upcomingEvents, openJobs }
  stats: () => (API_UNREACHABLE_FROM_HERE ? Promise.resolve(null) : axiosClient.get('/public/stats').then((res) => res.data)),
}
