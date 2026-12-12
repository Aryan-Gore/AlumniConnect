import { axiosClient, cleanParams } from './axiosClient'

const data = (res) => res.data

// Everything here is ROLE_ADMIN only. Spring Boot is responsible for invoking
// the Python/Pandas analytics job and persisting the results, so the frontend
// only ever talks to one backend — see the note in axiosClient.js.
export const adminApi = {
  // { totalAlumni, activeAlumni, claimedProfiles, unclaimedProfiles, upcomingEvents, activeMentorships,
  //   publishedJobs, pendingJobApprovals, byDepartment: [{label, value}], byGraduationYear: [{label, value}] }
  dashboardSummary: () => axiosClient.get('/admin/dashboard/summary').then(data),

  // Each resolves to [{ label, value }]
  alumniByDepartment: () => axiosClient.get('/admin/analytics/alumni-by-department').then(data),
  alumniByInstitute: () => axiosClient.get('/admin/analytics/alumni-by-institute').then(data),
  alumniByBatch: () => axiosClient.get('/admin/analytics/alumni-by-batch').then(data),
  alumniByIndustry: () => axiosClient.get('/admin/analytics/alumni-by-industry').then(data),
  alumniByLocation: () => axiosClient.get('/admin/analytics/alumni-by-location').then(data),

  // [{ id, adminEmail, action, details, timestamp }], newest first. params: { action }
  auditLog: (params) => axiosClient.get('/admin/audit-log', { params: cleanParams(params) }).then(data),

  // ---- Feed moderation ----
  // params: { query, before, limit } -> { items: Post[], nextBefore }  (cursor paging; pass nextBefore back as `before`)
  posts: (params) => axiosClient.get('/admin/posts', { params: cleanParams(params) }).then(data),
  postComments: (postId) => axiosClient.get(`/admin/posts/${postId}/comments`).then(data),
  removePost: (postId) => axiosClient.delete(`/admin/posts/${postId}`).then(() => undefined),
  removeComment: (postId, commentId) =>
    axiosClient.delete(`/admin/posts/${postId}/comments/${commentId}`).then(() => undefined),

  // ---- Chat moderation (department rooms only) ----
  removeChatMessage: (messageId) => axiosClient.delete(`/admin/chat/messages/${messageId}`).then(() => undefined),

  // ---- User management ----
  // params: { query, role, page, size } -> Spring Page { content: [{ id, fullName, email, role, active,
  // profilePhotoUrl, departmentName, createdAt }], totalPages, number, totalElements }
  users: (params) => axiosClient.get('/admin/users', { params: cleanParams(params) }).then(data),
  // The backend field is `active` (not `isActive`) - sending the wrong name made this a silent 400.
  setUserActive: (userId, active) => axiosClient.patch(`/admin/users/${userId}/status`, { active }).then(data),
}
