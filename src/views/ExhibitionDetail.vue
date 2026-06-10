<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useExhibitionStore } from '@/stores/exhibition'
import { useDiaryStore } from '@/stores/diary'
import { useUserStore } from '@/stores/user'
import { EXHIBITION_STATUS_NAMES, EXHIBITION_STATUS_COLORS, REGISTRATION_STATUS_NAMES, REGISTRATION_STATUS_COLORS } from '@/types'
import { ExhibitionStatus as ES, RegistrationStatus as RS } from '@/types'
import type { Diary, ExhibitionRegistration } from '@/types'
import ExhibitCard from '@/components/gallery/ExhibitCard.vue'

const route = useRoute()
const router = useRouter()
const exhibitionStore = useExhibitionStore()
const diaryStore = useDiaryStore()
const userStore = useUserStore()

const isLoading = ref(true)
const showRegisterModal = ref(false)
const selectedDiaryIds = ref<string[]>([])
const registerSuccess = ref(false)

const exhibitionId = computed(() => route.params.id as string)

const exhibition = computed(() => {
  return exhibitionStore.getExhibitionById(exhibitionId.value)
})

const status = computed(() => {
  if (!exhibition.value) return ES.UPCOMING
  return exhibitionStore.getExhibitionStatus(exhibition.value)
})

const statusName = computed(() => EXHIBITION_STATUS_NAMES[status.value])
const statusColor = computed(() => EXHIBITION_STATUS_COLORS[status.value])

const acceptedExhibits = computed(() => {
  if (!exhibition.value) return []
  const diaries = exhibitionStore.getAcceptedExhibits(exhibitionId.value)
  return diaryStore.getExhibits(diaries)
})

const userRegistrations = computed(() => {
  if (!userStore.currentUserId) return []
  return exhibitionStore.registrations.filter(
    r => r.exhibitionId === exhibitionId.value && r.userId === userStore.currentUserId
  )
})

const eligibleDiaries = computed(() => {
  if (!userStore.currentUserId) return []
  return diaryStore.currentUserDiaries.filter((d: Diary) => 
    d.isPublic && !userRegistrations.value.some(r => r.diaryId === d.id)
  )
})

const canRegister = computed(() => {
  return status.value === ES.OPEN && userStore.currentUserId && eligibleDiaries.value.length > 0
})

function formatDate(timestamp: number): string {
  return exhibitionStore.formatTime(timestamp)
}

function openRegisterModal() {
  selectedDiaryIds.value = []
  registerSuccess.value = false
  showRegisterModal.value = true
}

function closeRegisterModal() {
  showRegisterModal.value = false
}

function toggleDiarySelection(diaryId: string) {
  const index = selectedDiaryIds.value.indexOf(diaryId)
  if (index === -1) {
    selectedDiaryIds.value.push(diaryId)
  } else {
    selectedDiaryIds.value.splice(index, 1)
  }
}

function submitRegistration() {
  if (!exhibition.value || selectedDiaryIds.value.length === 0) return

  let successCount = 0
  selectedDiaryIds.value.forEach(diaryId => {
    const result = exhibitionStore.registerDiary(exhibitionId.value, diaryId)
    if (result) successCount++
  })

  if (successCount > 0) {
    registerSuccess.value = true
    setTimeout(() => {
      showRegisterModal.value = false
      registerSuccess.value = false
    }, 1500)
  }
}

function cancelRegistration(registrationId: string) {
  if (confirm('确定要取消报名吗？')) {
    exhibitionStore.cancelRegistration(registrationId)
  }
}

function getDiaryById(diaryId: string): Diary | undefined {
  return diaryStore.getDiaryById(diaryId)
}

function goBack() {
  router.back()
}

function goToDiary(diaryId: string) {
  router.push(`/diary/${diaryId}`)
}

onMounted(async () => {
  isLoading.value = true
  await new Promise(resolve => setTimeout(resolve, 300))
  isLoading.value = false
})
</script>

<template>
  <div class="space-y-6">
    <button 
      class="btn-pixel text-sm text-gray-400 border-gray-600"
      @click="goBack"
    >
      ← 返回
    </button>

    <div v-if="isLoading" class="text-center py-16">
      <div class="text-4xl mb-4 animate-pulse">🎨</div>
      <p class="text-gray-500 font-vt323 text-xl">正在加载巡展详情...</p>
    </div>

    <template v-else>
      <div v-if="!exhibition" class="text-center py-16 bg-gray-900/30 rounded-lg border border-gray-800">
        <div class="text-6xl mb-4 opacity-50">❓</div>
        <p class="text-gray-500 font-vt323 text-xl mb-2">巡展不存在</p>
        <button 
          class="btn-pixel mt-4 text-diary-fresh border-diary-fresh"
          @click="goBack"
        >
          返回列表
        </button>
      </div>

      <template v-else>
        <div class="bg-gray-900/50 border-2 rounded-lg overflow-hidden" :style="{ borderColor: statusColor + '40' }">
          <div class="p-8">
            <div class="flex items-start gap-6">
              <div class="text-7xl">{{ exhibition.icon }}</div>
              <div class="flex-1">
                <div class="flex items-center gap-3 mb-3">
                  <h1 class="font-vt323 text-3xl text-white">{{ exhibition.title }}</h1>
                  <span
                    class="state-indicator text-sm font-vt323"
                    :style="{ color: statusColor, borderColor: statusColor }"
                  >
                    {{ statusName }}
                  </span>
                </div>
                <div class="flex gap-2 mb-4 flex-wrap">
                  <span
                    v-for="tag in exhibition.tags"
                    :key="tag"
                    class="text-sm px-3 py-1 rounded bg-gray-800 text-gray-400 font-vt323"
                  >
                    #{{ tag }}
                  </span>
                </div>
                <p class="text-gray-400 font-vt323 leading-relaxed">{{ exhibition.description }}</p>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-4 gap-px bg-gray-800">
            <div class="bg-gray-900/50 p-4 text-center">
              <div class="text-gray-500 text-xs font-vt323 mb-1">📅 报名开始</div>
              <div class="text-gray-200 font-vt323 text-sm">{{ formatDate(exhibition.registrationStartTime) }}</div>
            </div>
            <div class="bg-gray-900/50 p-4 text-center">
              <div class="text-gray-500 text-xs font-vt323 mb-1">📅 报名截止</div>
              <div class="text-gray-200 font-vt323 text-sm">{{ formatDate(exhibition.registrationEndTime) }}</div>
            </div>
            <div class="bg-gray-900/50 p-4 text-center">
              <div class="text-gray-500 text-xs font-vt323 mb-1">🏆 结果揭晓</div>
              <div class="text-gray-200 font-vt323 text-sm">{{ formatDate(exhibition.resultAnnounceTime) }}</div>
            </div>
            <div class="bg-gray-900/50 p-4 text-center">
              <div class="text-gray-500 text-xs font-vt323 mb-1">🎪 展览时间</div>
              <div class="text-gray-200 font-vt323 text-sm">{{ formatDate(exhibition.startTime) }} - {{ formatDate(exhibition.endTime) }}</div>
            </div>
          </div>
        </div>

        <div class="grid md:grid-cols-3 gap-6">
          <div class="md:col-span-2 space-y-6">
            <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-6">
              <h2 class="font-vt323 text-xl text-diary-fresh mb-4">📋 参展要求</h2>
              <ul class="space-y-2">
                <li 
                  v-for="(req, index) in exhibition.requirements" 
                  :key="index"
                  class="flex items-start gap-2 text-gray-300 font-vt323 text-sm"
                >
                  <span class="text-diary-fresh">●</span>
                  <span>{{ req }}</span>
                </li>
              </ul>
            </div>

            <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-6">
              <h2 class="font-vt323 text-xl text-diary-fresh mb-4">
                🖼️ 入选作品 
                <span class="text-sm text-gray-500">({{ acceptedExhibits.length }} 件)</span>
              </h2>
              
              <div v-if="status !== ES.RESULT && acceptedExhibits.length === 0" class="text-center py-8">
                <div class="text-4xl mb-2 opacity-50">⏳</div>
                <p class="text-gray-500 font-vt323">结果将于 {{ formatDate(exhibition.resultAnnounceTime) }} 揭晓</p>
              </div>

              <div v-else-if="acceptedExhibits.length === 0" class="text-center py-8">
                <div class="text-4xl mb-2 opacity-50">🖼️</div>
                <p class="text-gray-500 font-vt323">暂无入选作品</p>
              </div>

              <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ExhibitCard
                  v-for="exhibit in acceptedExhibits"
                  :key="exhibit.diary.id"
                  :exhibit="exhibit"
                />
              </div>
            </div>
          </div>

          <div class="space-y-6">
            <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-6">
              <h2 class="font-vt323 text-xl text-diary-fresh mb-4">📊 报名情况</h2>
              <div class="mb-4">
                <div class="flex justify-between text-sm font-vt323 mb-2">
                  <span class="text-gray-400">已报名</span>
                  <span class="text-gray-200">{{ exhibition.currentParticipants }} / {{ exhibition.maxParticipants }}</span>
                </div>
                <div class="h-3 bg-gray-800 rounded-full overflow-hidden">
                  <div 
                    class="h-full rounded-full transition-all duration-500"
                    :style="{ 
                      width: Math.min(100, (exhibition.currentParticipants / exhibition.maxParticipants) * 100) + '%',
                      backgroundColor: statusColor
                    }"
                  ></div>
                </div>
              </div>

              <button
                v-if="canRegister"
                class="w-full btn-pixel py-3 text-lg bg-diary-fresh/20 text-diary-fresh border-diary-fresh hover:bg-diary-fresh/30 transition-colors"
                @click="openRegisterModal"
              >
                📝 立即报名
              </button>
              <button
                v-else-if="status === ES.UPCOMING"
                class="w-full btn-pixel py-3 text-gray-500 border-gray-600 cursor-not-allowed"
                disabled
              >
                ⏳ 报名尚未开始
              </button>
              <button
                v-else-if="status === ES.CLOSED"
                class="w-full btn-pixel py-3 text-gray-500 border-gray-600 cursor-not-allowed"
                disabled
              >
                🔒 报名已截止
              </button>
              <button
                v-else-if="status === ES.RESULT"
                class="w-full btn-pixel py-3 text-purple-400 border-purple-500"
                disabled
              >
                🏆 结果已揭晓
              </button>
            </div>

            <div class="bg-gray-900/50 border border-gray-800 rounded-lg p-6">
              <h2 class="font-vt323 text-xl text-diary-fresh mb-4">🎭 策展人</h2>
              <div class="flex items-center gap-3">
                <div class="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center text-2xl">
                  🎨
                </div>
                <div>
                  <div class="text-white font-vt323 text-lg">{{ exhibition.curator }}</div>
                  <p v-if="exhibition.curatorBio" class="text-gray-500 font-vt323 text-xs mt-1">
                    {{ exhibition.curatorBio }}
                  </p>
                </div>
              </div>
            </div>

            <div v-if="exhibition.venue" class="bg-gray-900/50 border border-gray-800 rounded-lg p-6">
              <h2 class="font-vt323 text-xl text-diary-fresh mb-4">📍 展览地点</h2>
              <p class="text-gray-300 font-vt323">{{ exhibition.venue }}</p>
            </div>

            <div v-if="userRegistrations.length > 0" class="bg-gray-900/50 border border-gray-800 rounded-lg p-6">
              <h2 class="font-vt323 text-xl text-diary-fresh mb-4">📋 我的报名</h2>
              <div class="space-y-3">
                <div 
                  v-for="reg in userRegistrations" 
                  :key="reg.id"
                  class="bg-gray-800/50 rounded p-3"
                >
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-white font-vt323 text-sm truncate flex-1">
                      {{ getDiaryById(reg.diaryId)?.title || '未知日记' }}
                    </span>
                    <span
                      class="state-indicator text-xs font-vt323 ml-2 whitespace-nowrap"
                      :style="{ 
                        color: REGISTRATION_STATUS_COLORS[reg.status],
                        borderColor: REGISTRATION_STATUS_COLORS[reg.status]
                      }"
                    >
                      {{ REGISTRATION_STATUS_NAMES[reg.status] }}
                    </span>
                  </div>
                  <div class="text-xs text-gray-500 font-vt323 mb-2">
                    报名时间：{{ formatDate(reg.appliedAt) }}
                  </div>
                  <div v-if="reg.reviewNote" class="text-xs text-gray-400 font-vt323 bg-gray-900/50 rounded p-2">
                    💬 {{ reg.reviewNote }}
                  </div>
                  <button
                    v-if="status === ES.OPEN && reg.status === RS.PENDING"
                    class="mt-2 text-xs text-red-400 hover:text-red-300 font-vt323"
                    @click="cancelRegistration(reg.id)"
                  >
                    取消报名
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </template>

    <div v-if="showRegisterModal" class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div class="bg-gray-900 border-2 border-diary-fresh rounded-lg w-full max-w-2xl max-h-[80vh] overflow-hidden">
        <div class="p-6 border-b border-gray-800 flex items-center justify-between">
          <h2 class="font-vt323 text-xl text-diary-fresh">📝 选择日记报名</h2>
          <button 
            class="text-gray-500 hover:text-white text-xl"
            @click="closeRegisterModal"
          >
            ✕
          </button>
        </div>

        <div class="p-6 overflow-y-auto max-h-96">
          <div v-if="registerSuccess" class="text-center py-8">
            <div class="text-6xl mb-4">🎉</div>
            <p class="text-diary-fresh font-vt323 text-xl">报名成功！</p>
            <p class="text-gray-500 font-vt323 mt-2">请耐心等待评审结果</p>
          </div>

          <template v-else>
            <p class="text-gray-400 font-vt323 text-sm mb-4">
              选择你要报名的公开日记（可多选）
            </p>

            <div v-if="eligibleDiaries.length === 0" class="text-center py-8">
              <div class="text-4xl mb-2 opacity-50">📝</div>
              <p class="text-gray-500 font-vt323">暂无可报名的公开日记</p>
              <p class="text-gray-600 font-vt323 text-sm mt-1">快去创建一篇公开日记吧</p>
            </div>

            <div v-else class="space-y-3">
              <div
                v-for="diary in eligibleDiaries"
                :key="diary.id"
                class="diary-select-item p-4 border-2 rounded-lg cursor-pointer transition-all"
                :class="selectedDiaryIds.includes(diary.id) ? 'border-diary-fresh bg-diary-fresh/10' : 'border-gray-700 hover:border-gray-600'"
                @click="toggleDiarySelection(diary.id)"
              >
                <div class="flex items-center gap-3">
                  <div class="w-6 h-6 border-2 rounded flex items-center justify-center"
                    :class="selectedDiaryIds.includes(diary.id) ? 'border-diary-fresh bg-diary-fresh' : 'border-gray-600'"
                  >
                    <span v-if="selectedDiaryIds.includes(diary.id)" class="text-black text-sm">✓</span>
                  </div>
                  <div class="flex-1">
                    <h3 class="font-vt323 text-white">{{ diary.title }}</h3>
                    <p class="text-gray-500 font-vt323 text-xs mt-1 line-clamp-1">
                      {{ diary.content.text }}
                    </p>
                  </div>
                  <button
                    class="btn-pixel text-xs text-gray-400 border-gray-600"
                    @click.stop="goToDiary(diary.id)"
                  >
                    查看
                  </button>
                </div>
              </div>
            </div>
          </template>
        </div>

        <div class="p-6 border-t border-gray-800 flex justify-end gap-3">
          <button
            class="btn-pixel px-6 py-2 text-gray-400 border-gray-600"
            @click="closeRegisterModal"
          >
            取消
          </button>
          <button
            class="btn-pixel px-6 py-2 text-diary-fresh border-diary-fresh bg-diary-fresh/20"
            :disabled="selectedDiaryIds.length === 0 || registerSuccess"
            :class="{ 'opacity-50 cursor-not-allowed': selectedDiaryIds.length === 0 || registerSuccess }"
            @click="submitRegistration"
          >
            确认报名 ({{ selectedDiaryIds.length }})
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.diary-select-item:hover {
  background-color: rgba(57, 255, 20, 0.05);
}
</style>
