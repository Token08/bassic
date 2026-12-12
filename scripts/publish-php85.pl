#!/usr/bin/perl
use strict;
use warnings;
use FindBin qw($RealBin);

exit 0 if exists $ENV{REQUEST_METHOD};

my $php = "/usr/local/bin/php8.5";
exec { $php } $php, "-q", "-f", "$RealBin/publish.php"
    or die "Could not start PHP 8.5: $!\n";
