// 本人の感想を、前の感想を消さずに下に足すSQL。arrived は、今届いた感想を渡す番号。例: ?2。感想が null なら、何も足さない
// 読んでから書き戻すと、同時に届いたもう1つの感想を消すことがあるので、足す所までデータベースにさせる
export const appendThoughts = (arrived: `?${number}`): string => `
  CASE
    WHEN ${arrived} IS NULL THEN thoughts
    WHEN thoughts IS NULL THEN ${arrived}
    -- 同じ呼び出しがもう1度届いても、2つにしない
    WHEN thoughts = ${arrived}
      OR substr(thoughts, -length(${arrived}) - 2) = char(10, 10) || ${arrived} THEN thoughts
    ELSE thoughts || char(10, 10) || ${arrived}
  END`
