<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useExhibitionStore } from '@/stores/exhibition'
import { useDiaryStore } from '@/stores/diary'
import { useUserStore } from '@/stores/user'
import { 
  EXHIBITION_STATUS_NAMES, EXHIBITION_STATUS_COLORS,
  REGISTRATION_STATUS_NAMES, REGISTRATION_STATUS_COLORS 
} from '@/types'
import { RegistrationStatus as RS, ExhibitionStatus as ES } from '@/types'
import type { ExhibitionRegistration, Exhibition } from '@/types'

const router = useRouter()
const exhibitionStore = useExhibitionStore()
const diaryStore = useDiaryStore()
const userStore = useUserStore()

const isLoading = ref(true)
const activeFilter = ref<'all' | 'pending' | 'accepted' | 'rejected'>('all')

const userRegistrations = computed(() => {
  if (!userStore.currentUserId) return []
  return exhibitionStore.getUserRegistrations(userStore.currentUserId)
})

const filteredRegistrations = computed(() => {
  if (activeFilter.value === 'all') {
    return userRegistrations.value
  }
  const statusMap: Record<string, RS> = {
    pending: RS.PENDING,
    accepted: RS.ACCEPTED,
    rejected: RS.REJECTED
  }
  return userRegistrations.value.filter(r => r.status === statusMap[activeFilter.value])
})

const stats = computed(() => ({
  total: userRegistrations.value.length,
  pending: userRegistrations.value.filter(r => r.status === RS.PENDING).length,
  accepted: userRegistrations.value.filter(r => r.status === RS.ACCEPTED).length,
  rejected: userRegistrations.value.filter(r => r.status === RS.REJECTED).length
}))

function getExhibition(exhibitionId: string): Exhibition | undefined {
  return exhibitionStore.getExhibitionById(exhibitionId)
}

function getExhibitionStatus(exhibitionId: string) {
  const exhibition = getExhibition(exhibitionId)
  if (!exhibition) return ES.UPCOMING
  return exhibitionStore.getExhibitionStatus(exhibition)
}

function getExhibitionStatusName(exhibitionId: string) {
  return EXHIBITION_STATUS_NAMES[getExhibitionStatus(exhibitionId)]
}

function getExhibitionStatusColor(exhibitionId: string) {
  return EXHIBITION_STATUS_COLORS[getExhibitionStatus(exhibitionId)]
}

function getDiaryTitle(diaryId: string): string {
  const diary = diaryStore.getDiaryById(diaryId)
  return diary?.title || '未知日记'
}

function formatDate(timestamp: number): string {
  return exhibitionStore.formatTime(timestamp)
}

function goToExhibition(exhibitionId: string) {
  router.push(`/exhibition/${exhibitionId}`)
}

function goToDiary(diaryId: string, e: Event) {
  e.stopPropagation()
  router.push(`/diary/${diaryId}`)
}

function cancelRegistration(registrationId: string, e: Event) {
  e.stopPropagation()
  if (confirm('确定要取消报名吗？')) {
    exhibitionStore.cancelRegistration(registrationId)
  }
}

function canCancel(registration: ExhibitionRegistration): boolean {
  const status = getExhibitionStatus(registration.exhibitionId)
  return status === ES.OPEN && registration.status === RS.PENDING
}

onMounted(async () => {
  isLoading.value = true
  await new Promise(resolve => setTimeout(resolve, 300))
  isLoading.value = false
})
</script>

<template>
  <div class="space-y-6">
    <div class="text-center py-8 bg-gradient-to-b from-gray-900/50 to-transparent rounded-lg">
      <div class="text-6xl mb-4">📋</div>
      <h1 class="font-vt323 text-4xl text-diary-fresh glow-text mb-2">
        我的报名
      </h1>
      <p class="text-gray-400 font-vt323 text-lg mb-2">
        查看所有巡展报名记录与入展结果
      </p>
    </div>

    <div class="ascii-divider text-gray-700">
      ================================================================================
    </div>

    <div class="grid grid-cols-4 gap-4">
      <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-4 text-center">
        <div class="text-3xl font-vt323 text-white mb-1">{{ stats.total }}</div>
        <div class="text-gray-500 font-vt323 text-sm">总报名</div>
      </div>
      <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-4 text-center">
        <div class="text-3xl font-vt323 mb-1" :style="{ color: REGISTRATION_STATUS_COLORS.pending }">
          {{ stats.pending }}
        </div>
        <div class="text-gray-500 font-vt323 text-sm">待评审</div>
      </div>
      <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-4 text-center">
        <div class="text-3xl font-vt323 mb-1" :style="{ color: REGISTRATION_STATUS_COLORS.accepted }">
          {{ stats.accepted }}
        </div>
        <div class="text-gray-500 font-vt323 text-sm">已入选</div>
      </div>
      <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-4 text-center">
        <div class="text-3xl font-vt323 mb-1" :style="{ color: REGISTRATION_STATUS_COLORS.rejected }">
          {{ stats.rejected }}
        </div>
        <div class="text-gray-500 font-vt323 text-sm">未入选</div>
      </div>
    </div>

    <div class="flex gap-2 justify-center flex-wrap">
      <button
        v-for="filter in [
          { key: 'all', label: '全部', color: 'gray' },
          { key: 'pending', label: '待评审', color: 'yellow' },
          { key: 'accepted', label: '已入选', color: 'green' },
          { key: 'rejected', label: '未入选', color: 'red' }
        ]"
        :key="filter.key"
        class="btn-pixel px-4 py-2 font-vt323 text-sm"
        :class="activeFilter === filter.key 
          ? filter.color === 'green' ? 'bg-diary-fresh/20 text-diary-fresh border-diary-fresh'
            : filter.color === 'yellow' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500'
            : filter.color === 'red' ? 'bg-red-500/20 text-red-400 border-red-500'
            : 'bg-gray-700/50 text-gray-300 border-gray-600'
          : 'text-gray-500 border-gray-700'"
        @click="activeFilter = filter.key as any"
      >
        {{ filter.label }}
      </button>
    </div>

    <div v-if="isLoading" class="text-center py-16">
      <div class="text-4xl mb-4 animate-pulse">📋</div>
      <p class="text-gray-500 font-vt323 text-xl">正在加载报名记录...</p>
    </div>

    <template v-else>
      <div v-if="filteredRegistrations.length === 0" class="text-center py-16 bg-gray-900/30 rounded-lg border border-gray-800">
        <div class="text-6xl mb-4 opacity-50">📭</div>
        <p class="text-gray-500 font-vt323 text-xl mb-2">
          暂无报名记录
        </p>
        <p class="text-gray-600 font-vt323 text-sm mb-4">
          快去巡展广场看看有哪些精彩的展览吧
        </p>
        <button 
          class="btn-pixel text-diary-fresh border-diary-fresh"
          @click="router.push('/exhibition')"
        >
          🎪 前往巡展广场
        </button>
      </div>

      <div v-else class="space-y-4">
        <div
          v-for="registration in filteredRegistrations"
          :key="registration.id"
          class="bg-gray-900/50 border-2 rounded-lg cursor-pointer overflow-hidden transition-all duration-300 hover:transform hover:-translate-y-0.5 hover:shadow-lg"
          :style="{ borderColor: getExhibitionStatusColor(registration.exhibitionId) + '30' }"
          @click="goToExhibition(registration.exhibitionId)"
        >
          <div class="p-5">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <div class="text-3xl">{{ getExhibition(registration.exhibitionId)?.icon || '🎪' }}</div>
                <div>
                  <h3 class="font-vt323 text-lg text-white mb-1">
                    {{ getExhibition(registration.exhibitionId)?.title || '未知巡展' }}
                  </h3>
                  <div class="flex items-center gap-2">
                    <span
                      class="state-indicator text-xs font-vt323"
                      :style="{ 
                        color: getExhibitionStatusColor(registration.exhibitionId),
                        borderColor: getExhibitionStatusColor(registration.exhibitionId)
                      }"
                    >
                      {{ getExhibitionStatusName(registration.exhibitionId) }}
                    </span>
                    <span class="text-gray-600">|</span>
                    <span class="text-gray-500 font-vt323 text-xs">
                      报名时间：{{ formatDate(registration.appliedAt) }}
                    </span>
                  </div>
                </div>
              </div>
              <span
                class="state-indicator text-sm font-vt323"
                :style="{ 
                  color: REGISTRATION_STATUS_COLORS[registration.status],
                  borderColor: REGISTRATION_STATUS_COLORS[registration.status]
                }"
              >
                {{ REGISTRATION_STATUS_NAMES[registration.status] }}
              </span>
            </div>

            <div class="bg-gray-800/50 rounded-lg p-4">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <span class="text-gray-500 font-vt323 text-sm">📝 报名作品：</span>
                  <span class="text-white font-vt323">{{ getDiaryTitle(registration.diaryId) }}</span>
                </div>
                <button
                  class="btn-pixel text-xs text-gray-400 border-gray-600"
                  @click="goToDiary(registration.diaryId, $event)"
                >
                  查看日记
                </button>
              </div>
            </div>

            <div v-if="registration.reviewNote" class="mt-4 bg-gray-800/30 rounded-lg p-4 border border-gray-700/50">
              <div class="flex items-start gap-2">
                <span class="text-lg">💬</span>
                <div>
                  <div class="text-gray-500 font-vt323 text-xs mb-1">评审留言</div>
                  <p class="text-gray-300 font-vt323 text-sm">{{ registration.reviewNote }}</p>
                </div>
              </div>
            </div>

            <div v-if="canCancel(registration)" class="mt-4 flex justify-end">
              <button
                class="btn-pixel text-xs text-red-400 border-red-500/50 hover:bg-red-500/10"
                @click="cancelRegistration(registration.id, $event)"
              >
                ✕ 取消报名
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <div class="ascii-divider text-gray-700 mt-12">
      ================================================================================
    </div>

    <div class="text-center text-gray-600 font-vt323 text-sm py-4">
      <p>💡 小贴士：保持日记的新鲜感和独特性，更容易获得策展人的青睐哦</p>
    </div>
  </div>
</template>
