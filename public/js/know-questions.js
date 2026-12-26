// Questions for "How Well Do You Know Me?" — written to the player the question is about.
// Beginner-friendly English with a Korean version. One per line: id | English | Korean.
// Keep an id the same once it's in use: rooms remember which questions they've had by id.
const RAW = {
  fav: `
f1 | What is your favorite snack? | 가장 좋아하는 간식은?
f2 | What is your favorite season? | 가장 좋아하는 계절은?
f3 | What color do you like most? | 가장 좋아하는 색은?
f4 | What food can you eat every day? | 매일 먹을 수 있는 음식은?
f5 | What is your favorite movie? | 가장 좋아하는 영화는?
f6 | What music do you listen to most? | 가장 자주 듣는 음악은?
f7 | What drink do you order at a cafe? | 카페에 가면 무엇을 주문해요?
f8 | What is your favorite animal? | 가장 좋아하는 동물은?
f9 | What is your favorite day of the week? | 가장 좋아하는 요일은?
f10 | What ice cream flavor do you choose? | 아이스크림은 무슨 맛을 골라요?
f11 | What food do you not like? | 싫어하는 음식은?
f12 | What is your favorite holiday? | 가장 좋아하는 명절이나 기념일은?`,
  daily: `
d1 | What do you do first in the morning? | 아침에 일어나서 제일 먼저 하는 일은?
d2 | What app do you use most? | 가장 많이 쓰는 앱은?
d3 | What do you do when you are stressed? | 스트레스를 받으면 뭘 해요?
d4 | What housework do you hate most? | 제일 하기 싫은 집안일은?
d5 | What time do you want to go to bed? | 몇 시에 자고 싶어요?
d6 | What do you always carry in your bag? | 가방에 항상 넣고 다니는 것은?
d7 | What do you often lose? | 자주 잃어버리는 물건은?
d8 | What can you cook best? | 가장 잘하는 요리는?
d9 | What do you do on a free Sunday? | 한가한 일요일에는 뭘 해요?
d10 | What makes you angry quickly? | 무엇 때문에 금방 화가 나요?
d11 | What makes you laugh? | 무엇을 보면 웃음이 나요?
d12 | What did you buy last? | 가장 최근에 산 물건은?`,
  us: `
u1 | Where did we first meet? | 우리가 처음 만난 곳은?
u2 | What did we eat on our first date? | 첫 데이트 때 뭘 먹었어요?
u3 | What is your favorite photo of us? | 우리 사진 중에서 가장 좋아하는 사진은?
u4 | What was our best trip? | 가장 좋았던 우리 여행은?
u5 | What did you think when you first saw me? | 나를 처음 봤을 때 무슨 생각을 했어요?
u6 | What do you like most about me? | 나의 어떤 점이 가장 좋아요?
u7 | What do I say too often? | 내가 너무 자주 하는 말은?
u8 | Who says sorry first? | 누가 먼저 사과해요?
u9 | What is the best gift I gave you? | 내가 준 선물 중에서 가장 좋은 것은?
u10 | What should we do more often? | 우리가 더 자주 해야 하는 것은?
u11 | What song makes you think of us? | 어떤 노래를 들으면 우리가 생각나요?
u12 | What food do we order most? | 우리가 가장 자주 시켜 먹는 음식은?`,
  dream: `
r1 | Where do you want to travel next? | 다음에 여행 가고 싶은 곳은?
r2 | What do you want to learn? | 배우고 싶은 것은?
r3 | You win a lot of money. What do you buy first? | 복권에 당첨되면 제일 먼저 뭘 살 거예요?
r4 | What was your dream job as a child? | 어렸을 때 꿈은 뭐였어요?
r5 | What superpower do you want? | 갖고 싶은 초능력은?
r6 | What famous person do you want to meet? | 만나고 싶은 유명한 사람은?
r7 | What pet do you want? | 키우고 싶은 동물은?
r8 | What country do you want to live in for a year? | 1년 동안 살아 보고 싶은 나라는?
r9 | What do you want in your dream house? | 꿈의 집에 꼭 있었으면 하는 것은?
r10 | You have one more free day. What do you do? | 쉬는 날이 하루 더 생기면 뭘 할 거예요?
r11 | What do you want for your next birthday? | 다음 생일에 받고 싶은 선물은?
r12 | What do you want to do in ten years? | 10년 후에 뭘 하고 싶어요?`,
  pick: `
p1 | Mountains or the beach? | 산이 좋아요, 바다가 좋아요?
p2 | Too hot or too cold? | 너무 더운 게 나아요, 너무 추운 게 나아요?
p3 | Call or text? | 전화가 좋아요, 문자가 좋아요?
p4 | Pour the sauce or dip in the sauce? | 탕수육, 부먹이에요 찍먹이에요?
p5 | Early morning or late night? | 이른 아침이 좋아요, 늦은 밤이 좋아요?
p6 | Cook at home or eat out? | 집밥이 좋아요, 외식이 좋아요?
p7 | Ramyeon or fried chicken? | 라면이에요, 치킨이에요?
p8 | No phone for a week or no coffee for a month? | 일주일 휴대폰 없이 살기, 한 달 커피 없이 살기?
p9 | See the past or see the future? | 과거를 보고 싶어요, 미래를 보고 싶어요?
p10 | A big party or a quiet dinner? | 큰 파티가 좋아요, 조용한 저녁 식사가 좋아요?
p11 | Always early or always ten minutes late? | 항상 일찍 오는 편이에요, 10분씩 늦는 편이에요?
p12 | Plan every hour or no plan at all? | 여행 갈 때 시간별 계획이에요, 무계획이에요?`,
};
export const KNOW_CATS = Object.keys(RAW);
export const QUESTIONS = KNOW_CATS.flatMap((cat) => RAW[cat].trim().split('\n').map((line) => {
  const [id, en, ko] = line.split('|').map((x) => x.trim());
  return { id, cat, en, ko };
}));
export const QUESTION = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
