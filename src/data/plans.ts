import type { CurrencyCode, PlanDefinition, PlanId } from '../types';

export const PLANS: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For personal everyday questions',
    monthlyUsd: 0,
    annualUsd: 0,
    monthlyInr: 0,
    annualInr: 0,
    limits: {
      chatDaily: 20,
      proReasoningMonthly: 0,
      imagesMonthly: 0,
      videosMonthly: 0,
      maxImageRes: 'Locked',
      maxVideoDuration: 'Locked',
    },
    highlights: [
      '20 Chat AI messages per day',
      'Fast 4.0 conversational model',
      'Multimodal image reading in chat',
      'Local conversation history',
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    audience: 'For creators, students & daily builders',
    monthlyUsd: 20,
    annualUsd: 16,
    monthlyInr: 1699,
    annualInr: 1359,
    limits: {
      chatDaily: null,
      proReasoningMonthly: 200,
      imagesMonthly: 50,
      videosMonthly: 0,
      maxImageRes: '1K',
      maxVideoDuration: 'Locked',
    },
    highlights: [
      'Unlimited Fast Chat + 200 Pro Reasoning turns',
      'Image Studio unlocked (50 generations / month)',
      'Text-to-Image & Image-to-Image editing',
      'Priority response throughput',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    audience: 'For filmmakers, studios & power users',
    monthlyUsd: 60,
    annualUsd: 48,
    monthlyInr: 4999,
    annualInr: 3999,
    limits: {
      chatDaily: null,
      proReasoningMonthly: null,
      imagesMonthly: 250,
      videosMonthly: 20,
      maxImageRes: '4K',
      maxVideoDuration: '15s @ 1080p',
    },
    highlights: [
      'Unlimited Fast & Pro Deep Reasoning Chat',
      'Video AI Studio unlocked (20 videos / month)',
      'Up to 15s 1080p Text-to-Video & Image-to-Video',
      '250 Ultra-HD Images / month (up to 4K resolution)',
    ],
  },
];

export function getPlanById(id: PlanId): PlanDefinition {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

export function formatPlanPrice(
  plan: PlanDefinition,
  cycle: 'monthly' | 'annual',
  currency: CurrencyCode
): string {
  const amount =
    currency === 'INR'
      ? cycle === 'annual'
        ? plan.annualInr
        : plan.monthlyInr
      : cycle === 'annual'
        ? plan.annualUsd
        : plan.monthlyUsd;

  if (amount === 0) {
    return currency === 'INR' ? '₹0' : '$0';
  }
  return currency === 'INR'
    ? `₹${amount.toLocaleString('en-IN')}`
    : `$${amount.toLocaleString('en-US')}`;
}

export const SHOWCASE_PRESETS = {
  images: [
    {
      title: 'Coastal Concrete Architecture',
      prompt:
        'Minimalist brutalist concrete villa perched on a misty coastal cliff at dawn, warm interior lighting glowing through floor-to-ceiling glass',
      aspectRatio: '16:9',
      imageUrl: '/src/assets/images/studio_preset_architecture_1796831246006.jpg',
    },
    {
      title: 'Matte Camera Lens Product',
      prompt:
        'Studio product photography of a matte black anodized aluminum mechanical camera lens on dark slate stone, soft diffused rim light',
      aspectRatio: '1:1',
      imageUrl: '/src/assets/images/studio_preset_product_1796831245056.jpg',
    },
  ],
  videos: [
    {
      title: 'Darjeeling Morning Mist Aerial',
      prompt:
        'Cinematic aerial tracking shot over emerald terraced tea plantations as morning mist drifts through the valley and golden sunlight breaks over ridges',
      aspectRatio: '16:9' as const,
      duration: '8s',
      thumbnailUrl: '/src/assets/images/video_preset_kinetic_1796831246004.jpg',
    },
  ],
  avatarUrl: '/src/assets/images/avatar_creator_profile_1796831245807.jpg',
};
