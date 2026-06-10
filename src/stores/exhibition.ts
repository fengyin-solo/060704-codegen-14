import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Exhibition, ExhibitionRegistration, RegistrationStatus, Diary } from '@/types'
import { ExhibitionStatus, RegistrationStatus as RS } from '@/types'
import { storage } from '@/utils/storage'
import { generateId } from '@/utils/id'
import { globalTimeline } from '@/engine/Timeline'
import { useDiaryStore } from './diary'
import { useUserStore } from './user'

let _diaryStore: any = null
let _userStore: any = null

const getDiaryStore = () => {
  if (!_diaryStore) {
    _diaryStore = useDiaryStore()
  }
  return _diaryStore
}

const getUserStore = () => {
  if (!_userStore) {
    _userStore = useUserStore()
  }
  return _userStore
}

export const useExhibitionStore = defineStore('exhibition', () => {
  const exhibitions = ref<Exhibition[]>([])
  const registrations = ref<ExhibitionRegistration[]>([])

  function init() {
    exhibitions.value = storage.getExhibitions()
    registrations.value = storage.getExhibitionRegistrations()

    if (exhibitions.value.length === 0) {
      createSampleExhibitions()
    }

    checkAllExhibitions()
  }

  function getExhibitionStatus(exhibition: Exhibition): ExhibitionStatus {
    const now = globalTimeline.getTime()
    if (now < exhibition.registrationStartTime) {
      return ExhibitionStatus.UPCOMING
    } else if (now >= exhibition.registrationStartTime && now <= exhibition.registrationEndTime) {
      return ExhibitionStatus.OPEN
    } else if (now > exhibition.registrationEndTime && now < exhibition.resultAnnounceTime) {
      return ExhibitionStatus.CLOSED
    } else {
      return ExhibitionStatus.RESULT
    }
  }

  function getExhibitionById(id: string): Exhibition | undefined {
    checkAndReviewExhibition(id)
    return exhibitions.value.find(e => e.id === id)
  }

  const upcomingExhibitions = computed(() => {
    return exhibitions.value
      .filter(e => getExhibitionStatus(e) !== ExhibitionStatus.RESULT)
      .sort((a, b) => a.startTime - b.startTime)
  })

  const pastExhibitions = computed(() => {
    return exhibitions.value
      .filter(e => getExhibitionStatus(e) === ExhibitionStatus.RESULT)
      .sort((a, b) => b.endTime - a.endTime)
  })

  function getUserRegistrations(userId: string): ExhibitionRegistration[] {
    checkAllExhibitions()
    return registrations.value.filter(r => r.userId === userId)
  }

  function getRegistrationByDiary(exhibitionId: string, diaryId: string): ExhibitionRegistration | undefined {
    checkAndReviewExhibition(exhibitionId)
    return registrations.value.find(r => r.exhibitionId === exhibitionId && r.diaryId === diaryId)
  }

  function hasUserRegistered(exhibitionId: string, userId: string): boolean {
    checkAndReviewExhibition(exhibitionId)
    return registrations.value.some(r => r.exhibitionId === exhibitionId && r.userId === userId)
  }

  function registerDiary(exhibitionId: string, diaryId: string): ExhibitionRegistration | null {
    const exhibition = getExhibitionById(exhibitionId)
    if (!exhibition) return null

    const status = getExhibitionStatus(exhibition)
    if (status !== ExhibitionStatus.OPEN) return null

    const existing = getRegistrationByDiary(exhibitionId, diaryId)
    if (existing) return null

    const userStore = getUserStore()
    const userId = userStore.currentUserId
    if (!userId) return null

    const diaryStore = getDiaryStore()
    const diary = diaryStore.getDiaryById(diaryId)
    if (!diary || !diary.isPublic || diary.ownerId !== userId) return null

    const now = globalTimeline.getTime()
    const registration: ExhibitionRegistration = {
      id: generateId(),
      exhibitionId,
      diaryId,
      userId,
      status: RS.PENDING,
      appliedAt: now
    }

    registrations.value.push(registration)
    storage.saveExhibitionRegistrations(registrations.value)

    const updatedExhibition = { ...exhibition, currentParticipants: exhibition.currentParticipants + 1 }
    const index = exhibitions.value.findIndex(e => e.id === exhibitionId)
    if (index !== -1) {
      exhibitions.value[index] = updatedExhibition
      storage.saveExhibitions(exhibitions.value)
    }

    return registration
  }

  function cancelRegistration(registrationId: string): boolean {
    const index = registrations.value.findIndex(r => r.id === registrationId)
    if (index === -1) return false

    const registration = registrations.value[index]
    const exhibition = getExhibitionById(registration.exhibitionId)
    if (!exhibition) return false

    const status = getExhibitionStatus(exhibition)
    if (status !== ExhibitionStatus.OPEN) return false

    registrations.value.splice(index, 1)
    storage.saveExhibitionRegistrations(registrations.value)

    const updatedExhibition = { ...exhibition, currentParticipants: Math.max(0, exhibition.currentParticipants - 1) }
    const expIndex = exhibitions.value.findIndex(e => e.id === registration.exhibitionId)
    if (expIndex !== -1) {
      exhibitions.value[expIndex] = updatedExhibition
      storage.saveExhibitions(exhibitions.value)
    }

    return true
  }

  function getRegistrationsByExhibition(exhibitionId: string): ExhibitionRegistration[] {
    checkAndReviewExhibition(exhibitionId)
    return registrations.value.filter(r => r.exhibitionId === exhibitionId)
  }

  function getAcceptedExhibits(exhibitionId: string): Diary[] {
    checkAndReviewExhibition(exhibitionId)
    const diaryStore = getDiaryStore()
    const acceptedRegistrations = registrations.value.filter(
      r => r.exhibitionId === exhibitionId && r.status === RS.ACCEPTED
    )
    return acceptedRegistrations
      .map(r => diaryStore.getDiaryById(r.diaryId))
      .filter((d): d is Diary => d !== undefined)
  }

  const ACCEPTED_NOTES = [
    '作品风格与主题高度契合，恭喜入选！',
    '独特的表达方式令人印象深刻，恭喜入选本次展览',
    '作品展现了出色的创意与技巧，欢迎加入展览',
    '你的日记完美诠释了本次展览主题，恭喜入选',
    '作品质量出众，成功入选本次巡展',
    '创意满满，非常符合本次展览的调性，恭喜入选',
    '从众多作品中脱颖而出，恭喜入选！',
    '作品入选本次展览，期待它在展期内的精彩呈现'
  ]

  const REJECTED_NOTES = [
    '作品风格与主题略有偏差，欢迎下次继续参与',
    '本次竞争激烈，期待下次看到你的作品',
    '作品很有特色，但与本次展览主题契合度稍低',
    '很遗憾未能入选，继续创作，下次一定行！',
    '作品还有提升空间，欢迎参加下一次巡展',
    '本次名额有限，期待下次看到更精彩的作品',
    '感谢参与！建议尝试更贴合主题的创作方向',
    '未能入选本次展览，但你的创意值得肯定'
  ]

  function calculateDiaryScore(diary: Diary): number {
    let score = 50

    const enabledEffects = diary.pipeline.filter(p => p.enabled).length
    score += enabledEffects * 5

    const stateScores: Record<string, number> = {
      fresh: 20,
      rotting: 15,
      rotted: 10,
      dying: 5,
      dead: 0,
      scheduled: 10
    }
    score += stateScores[diary.state] || 0

    if (diary.frozen) {
      score -= 10
    }

    score += Math.floor(Math.random() * 30) - 15

    return Math.max(0, Math.min(100, score))
  }

  function reviewExhibition(exhibitionId: string): boolean {
    const exhibition = exhibitions.value.find(e => e.id === exhibitionId)
    if (!exhibition) return false

    const status = getExhibitionStatus(exhibition)
    if (status !== ExhibitionStatus.RESULT) return false

    const pendingRegistrations = registrations.value.filter(
      r => r.exhibitionId === exhibitionId && r.status === RS.PENDING
    )

    if (pendingRegistrations.length === 0) return false

    const diaryStore = getDiaryStore()
    const now = globalTimeline.getTime()
    const acceptanceRate = 0.5 + Math.random() * 0.3

    const scored = pendingRegistrations.map(reg => {
      const diary = diaryStore.getDiaryById(reg.diaryId)
      const score = diary ? calculateDiaryScore(diary) : 50
      return { registration: reg, score }
    })

    scored.sort((a, b) => b.score - a.score)

    const acceptCount = Math.max(1, Math.floor(scored.length * acceptanceRate))

    scored.forEach((item, index) => {
      const isAccepted = index < acceptCount
      const notes = isAccepted ? ACCEPTED_NOTES : REJECTED_NOTES
      const reviewNote = notes[Math.floor(Math.random() * notes.length)]

      const regIndex = registrations.value.findIndex(r => r.id === item.registration.id)
      if (regIndex !== -1) {
        registrations.value[regIndex] = {
          ...registrations.value[regIndex],
          status: isAccepted ? RS.ACCEPTED : RS.REJECTED,
          reviewedAt: now,
          reviewNote
        }
      }
    })

    storage.saveExhibitionRegistrations(registrations.value)
    return true
  }

  function checkAndReviewExhibition(exhibitionId: string): void {
    const exhibition = exhibitions.value.find(e => e.id === exhibitionId)
    if (!exhibition) return

    const status = getExhibitionStatus(exhibition)
    if (status === ExhibitionStatus.RESULT) {
      const hasPending = registrations.value.some(
        r => r.exhibitionId === exhibitionId && r.status === RS.PENDING
      )
      if (hasPending) {
        reviewExhibition(exhibitionId)
      }
    }
  }

  function checkAllExhibitions(): void {
    exhibitions.value.forEach(exhibition => {
      checkAndReviewExhibition(exhibition.id)
    })
  }

  function formatTime(timestamp: number): string {
    const date = new Date(timestamp * 100)
    return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`
  }

  function getTimeRemaining(targetTime: number): { days: number; hours: number; minutes: number } {
    const now = globalTimeline.getTime()
    const diff = Math.max(0, targetTime - now)
    const days = Math.floor(diff / 2400)
    const hours = Math.floor((diff % 2400) / 100)
    const minutes = Math.floor((diff % 100) / (100 / 60))
    return { days, hours, minutes }
  }

  function createSampleExhibitions() {
    const now = globalTimeline.getTime()

    const sampleExhibitions: Exhibition[] = [
      {
        id: generateId(),
        title: '数字情书展',
        theme: 'love',
        description: '在数字世界中，爱意也会随时间慢慢腐朽。本次展览征集那些用代码书写的情书，见证数字时代的浪漫与消逝。每一封情书都是一段独特的数字记忆，在像素的衰变中呈现出别样的美丽。',
        icon: '💌',
        startTime: now + 500,
        endTime: now + 2000,
        registrationStartTime: now - 200,
        registrationEndTime: now + 300,
        resultAnnounceTime: now + 450,
        maxParticipants: 50,
        currentParticipants: 12,
        curator: '故障收藏家',
        curatorBio: '数字腐朽艺术爱好者，致力于收集那些在时间中慢慢消逝的数字记忆。',
        requirements: [
          '日记类型必须为「情书」类型',
          '日记必须设为公开',
          '内容积极健康，符合社区规范',
          '每人限投 3 篇'
        ],
        tags: ['情书', '浪漫', '限时'],
        venue: '线上展厅 A 区'
      },
      {
        id: generateId(),
        title: '梦魇影像展',
        theme: 'nightmare',
        description: '梦境与现实的边界在数字世界中变得模糊。本次展览探索人类潜意识中的黑暗美学，展示那些令人不安却又迷幻的数字梦魇作品。',
        icon: '🌑',
        startTime: now + 800,
        endTime: now + 2500,
        registrationStartTime: now + 100,
        registrationEndTime: now + 600,
        resultAnnounceTime: now + 750,
        maxParticipants: 30,
        currentParticipants: 8,
        curator: '时间旅人',
        curatorBio: '在时间轴上漫步的陌生人，喜欢收集各种奇异的数字梦境。',
        requirements: [
          '日记类型必须为「梦魇」类型',
          '日记必须设为公开',
          '鼓励使用多种失真效果',
          '每人限投 2 篇'
        ],
        tags: ['梦魇', '暗黑', '实验'],
        venue: '地下展厅 B 区'
      },
      {
        id: generateId(),
        title: '日常之光',
        theme: 'everyday',
        description: '平凡的日子里也有不平凡的瞬间。本次展览聚焦日常生活中的点滴记录，见证时间如何让普通的瞬间变得珍贵而模糊。',
        icon: '☀️',
        startTime: now - 500,
        endTime: now + 100,
        registrationStartTime: now - 1000,
        registrationEndTime: now - 600,
        resultAnnounceTime: now - 550,
        maxParticipants: 100,
        currentParticipants: 45,
        curator: '故障收藏家',
        curatorBio: '数字腐朽艺术爱好者，致力于收集那些在时间中慢慢消逝的数字记忆。',
        requirements: [
          '日记类型不限',
          '日记必须设为公开',
          '内容需与日常生活相关',
          '每人限投 5 篇'
        ],
        tags: ['日常', '生活', '治愈'],
        venue: '主展厅 C 区'
      },
      {
        id: generateId(),
        title: '像素复古展',
        theme: 'pixel',
        description: '回到早期互联网的黄金年代，用低分辨率的像素美学唤醒怀旧记忆。本次展览展示像素化风格的日记作品。',
        icon: '👾',
        startTime: now + 1500,
        endTime: now + 3500,
        registrationStartTime: now + 800,
        registrationEndTime: now + 1300,
        resultAnnounceTime: now + 1450,
        maxParticipants: 40,
        currentParticipants: 0,
        curator: '时间旅人',
        curatorBio: '在时间轴上漫步的陌生人，喜欢收集各种奇异的数字梦境。',
        requirements: [
          '日记必须使用像素化效果',
          '日记必须设为公开',
          '鼓励复古风格的内容',
          '每人限投 3 篇'
        ],
        tags: ['像素', '复古', '怀旧'],
        venue: '复古展厅 D 区'
      }
    ]

    exhibitions.value = sampleExhibitions
    storage.saveExhibitions(exhibitions.value)

    const diaryStore = getDiaryStore()
    const userStore = getUserStore()
    const publicDiaries = diaryStore.publicDiaries

    if (publicDiaries.length > 0) {
      const loveDiaries = publicDiaries.filter((d: Diary) => d.type === 'loveLetter')
      const nightmareDiaries = publicDiaries.filter((d: Diary) => d.type === 'nightmare')
      const everydayExhibition = sampleExhibitions[2]

      let regCount = 0
      publicDiaries.slice(0, 15).forEach((diary: Diary) => {
        const registration: ExhibitionRegistration = {
          id: generateId(),
          exhibitionId: everydayExhibition.id,
          diaryId: diary.id,
          userId: diary.ownerId,
          status: Math.random() > 0.3 ? RS.ACCEPTED : RS.REJECTED,
          appliedAt: everydayExhibition.registrationStartTime + Math.floor(Math.random() * 400),
          reviewedAt: everydayExhibition.resultAnnounceTime - 100 + Math.floor(Math.random() * 50),
          reviewNote: Math.random() > 0.3 ? '作品入选本次展览，感谢参与！' : '作品风格与主题略有偏差，欢迎下次继续参与。'
        }
        registrations.value.push(registration)
        regCount++
      })

      const updatedEveryday = { ...everydayExhibition, currentParticipants: regCount }
      const idx = exhibitions.value.findIndex(e => e.id === everydayExhibition.id)
      if (idx !== -1) {
        exhibitions.value[idx] = updatedEveryday
        storage.saveExhibitions(exhibitions.value)
      }
    }

    storage.saveExhibitionRegistrations(registrations.value)
  }

  return {
    exhibitions,
    registrations,
    init,
    getExhibitionStatus,
    getExhibitionById,
    upcomingExhibitions,
    pastExhibitions,
    getUserRegistrations,
    getRegistrationByDiary,
    hasUserRegistered,
    registerDiary,
    cancelRegistration,
    getRegistrationsByExhibition,
    getAcceptedExhibits,
    reviewExhibition,
    checkAndReviewExhibition,
    checkAllExhibitions,
    formatTime,
    getTimeRemaining
  }
})
