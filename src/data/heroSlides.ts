// Story chapters that cycle as the visitor scrolls through the hero animation.
// Each step is one chapter of the Hiccupviews story. Add, remove or reorder
// freely: the scroll length grows with the number of chapters.
export interface HeroSlide {
  label: string;
  title: string;
  text: string;
}

export const heroSlides: HeroSlide[] = [
  {
    label: 'The beginning',
    title: 'It started with curiosity.',
    text: 'When I first picked up a camera, I became interested in the ability to preserve a moment and share it from my own perspective.',
  },
  {
    label: 'The discovery',
    title: 'More than what meets the eye.',
    text: 'Over time, photography became more than simply documenting what was in front of me. It became a way of understanding people, exploring environments and expressing ideas.',
  },
  {
    label: 'The philosophy',
    title: 'Finding beauty in the ordinary.',
    text: 'Not every meaningful moment is extraordinary. Sometimes, it is the smallest gestures, the spontaneous reactions and the unnoticed details that tell the most compelling stories.',
  },
  {
    label: 'The people',
    title: 'Beyond the portrait.',
    text: 'Everyone has a different story, personality and way of expressing themselves. Through portrait photography, I aim to capture something that feels personal to the individual rather than simply creating an aesthetically pleasing image.',
  },
  {
    label: 'The experiences',
    title: 'Capturing how it felt.',
    text: 'An event is more than what happens on stage or in front of a crowd. It is the connection between people, the energy of the space and the intimate moments that exist within the experience.',
  },
  {
    label: 'The creative approach',
    title: 'Creating with intention.',
    text: 'From composition and lighting to colour and movement, every creative decision contributes to how a story is experienced. My approach is to balance artistic expression with the authenticity of the moment.',
  },
  {
    label: 'The evolution',
    title: 'Beyond the camera.',
    text: 'Hiccupviews is a growing creative identity that explores the intersection of photography, visual storytelling, design and digital experiences. It is a space to experiment with how stories can be captured, presented and experienced.',
  },
  {
    label: 'The identity',
    title: 'A different perspective.',
    text: 'Hiccupviews is about seeing familiar things differently, creating meaningful visual experiences and sharing stories that people can genuinely connect with.',
  },
];

export default heroSlides;
