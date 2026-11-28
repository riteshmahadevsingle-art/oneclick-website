FROM ruby:3.2-alpine

WORKDIR /app

RUN gem install webrick --no-document

COPY server.rb ./
COPY public ./public

RUN mkdir -p data uploads

ENV PORT=8080
EXPOSE 8080

CMD ["ruby", "server.rb"]
